"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/service";
import { refundPayment } from "@/lib/payments/service";
import { parseBRLToCents } from "@/lib/money";
import { audit } from "@/lib/audit";

export type ActState = { error?: string; ok?: string } | null;
const STATUSES = ["processing", "shipped", "delivered", "canceled"] as const;

export async function changeStatus(_: ActState, fd: FormData): Promise<ActState> {
  const { user } = await requireAdmin("operator");
  const id = z.string().uuid().parse(fd.get("id"));
  const to = z.enum(STATUSES).safeParse(fd.get("to"));
  if (!to.success) return { error: "Status inválido" };
  const db = createServiceClient();
  const { data: order } = await db.from("orders").select("status").eq("id", id).single();
  if (to.data === "canceled" && order && ["paid", "processing"].includes(order.status)) {
    return { error: "Pedido pago: use “Estornar pagamento” para devolver o valor ao cliente e cancelar." };
  }
  if (to.data === "canceled") {
    // Cancela Pix ainda em aberto na Stone para o cliente não pagar um pedido cancelado
    const { data: open } = await db.from("payments").select("id").eq("order_id", id).eq("status", "pending").not("provider_charge_id", "is", null);
    for (const p of open ?? []) await refundPayment(p.id, undefined, user.id, "Pedido cancelado pelo painel").catch(() => null);
  }
  const { error } = await db.rpc("transition_order", { p_order_id: id, p_to: to.data, p_note: String(fd.get("note") || "") || "Alterado no painel", p_actor: user.id });
  if (error) return { error: error.message.startsWith("TRANSICAO_INVALIDA") ? "Essa mudança de status não é permitida a partir do status atual." : error.message };
  await audit(user.id, "order_status", "orders", id, { to: to.data });
  revalidatePath(`/admin/pedidos/${id}`);
  return { ok: "Status atualizado." };
}

export async function saveTracking(_: ActState, fd: FormData): Promise<ActState> {
  const { supabase, user } = await requireAdmin("operator");
  const id = z.string().uuid().parse(fd.get("id"));
  const tracking = String(fd.get("tracking_code") ?? "").trim().slice(0, 60) || null;
  const carrier = String(fd.get("carrier") ?? "").trim().slice(0, 60) || null;
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 2000) || null;
  const { error } = await supabase.from("orders").update({ tracking_code: tracking, carrier }).eq("id", id);
  if (error) return { error: error.message };
  const { error: nErr } = await supabase.from("order_notes").upsert({ order_id: id, notes, updated_by: user.id, updated_at: new Date().toISOString() });
  if (nErr) return { error: nErr.message };
  if (tracking && fd.get("mark_shipped") === "on") {
    await createServiceClient().rpc("transition_order", { p_order_id: id, p_to: "shipped", p_note: `Enviado — rastreio ${tracking}`, p_actor: user.id });
  }
  revalidatePath(`/admin/pedidos/${id}`);
  return { ok: "Dados de envio salvos." };
}

export async function refund(_: ActState, fd: FormData): Promise<ActState> {
  const { user } = await requireAdmin("manager");
  const paymentId = z.string().uuid().parse(fd.get("payment_id"));
  const orderId = String(fd.get("order_id"));
  const raw = String(fd.get("amount") ?? "").trim();
  const amount = raw ? parseBRLToCents(raw) ?? -1 : undefined;
  if (amount === -1) return { error: "Valor inválido" };
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 3) return { error: "Informe o motivo do estorno." };
  if (fd.get("confirm") !== "on") return { error: "Confirme que deseja estornar." };
  try {
    const status = await refundPayment(paymentId, amount, user.id, reason);
    await audit(user.id, "refund", "payments", paymentId, { amount, reason, status });
    revalidatePath(`/admin/pedidos/${orderId}`);
    return { ok: status === "partially_refunded" ? "Estorno parcial solicitado." : "Estorno solicitado à Stone." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
