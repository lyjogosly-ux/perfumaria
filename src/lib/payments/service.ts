import "server-only";
import { getStoneConfig } from "../env";
import { createServiceClient } from "../supabase/service";
import { StoneApiError, StoneClient } from "./stone-client";
import {
  buildOrderPayload, friendlyDecline, parseProviderResponse, statementDescriptor,
  type OrderForPayment, type ParsedCharge,
} from "./stone-core";

export class PaymentUnavailableError extends Error {
  constructor() {
    super("Pagamentos ainda não habilitados: configure as credenciais Stone (STONE_API_PRODUCT e chaves).");
  }
}

export function paymentsEnabled() {
  return getStoneConfig() !== null;
}

function client() {
  const cfg = getStoneConfig();
  if (!cfg) throw new PaymentUnavailableError();
  return { cfg, api: new StoneClient(cfg) };
}

async function loadOrder(orderId: string) {
  const db = createServiceClient();
  const { data: order, error } = await db
    .from("orders")
    .select("id, number, status, total_cents, shipping_cents, discount_cents, installments, payment_method, customer, shipping_address, expires_at, order_items(product_name, volume_ml, variant_label, sku, unit_price_cents, quantity)")
    .eq("id", orderId)
    .single();
  if (error || !order) throw new Error("Pedido não encontrado");
  return order;
}

export type StartPaymentResult =
  | { ok: true; status: ParsedCharge["status"]; paymentId: string; pix?: { qrCode: string | null; qrCodeUrl: string | null; expiresAt: string | null } }
  | { ok: false; status: ParsedCharge["status"] | "error"; message: string; paymentId?: string };

/**
 * Inicia o pagamento de um pedido já criado (valores calculados no banco).
 * Protegido contra cobrança duplicada por:
 *  1) bloqueio se já existe pagamento aprovado/pendente válido;
 *  2) chave de idempotência única por tentativa, enviada à Stone e gravada no banco.
 */
export async function startPayment(input: { orderId: string; userId: string; cardToken?: string }): Promise<StartPaymentResult> {
  const { cfg, api } = client();
  const db = createServiceClient();
  const order = await loadOrder(input.orderId);

  if (!["pending_payment", "payment_failed"].includes(order.status)) {
    return { ok: false, status: "error", message: "Este pedido não está aguardando pagamento." };
  }

  const { data: previous } = await db.from("payments")
    .select("id, status, method, pix_qr_code, pix_qr_code_url, pix_expires_at, provider_order_id")
    .eq("order_id", order.id).order("created_at", { ascending: false });

  if (previous?.some((p) => p.status === "paid" || p.status === "authorized")) {
    return { ok: false, status: "error", message: "Este pedido já foi pago." };
  }
  const openPix = previous?.find((p) => p.method === "pix" && p.status === "pending" && p.pix_expires_at && new Date(p.pix_expires_at) > new Date());
  if (order.payment_method === "pix" && openPix) {
    return { ok: true, status: "pending", paymentId: openPix.id, pix: { qrCode: openPix.pix_qr_code, qrCodeUrl: openPix.pix_qr_code_url, expiresAt: openPix.pix_expires_at } };
  }
  const inFlight = previous?.find((p) => p.status === "pending" && !p.provider_order_id);
  if (inFlight) {
    return { ok: false, status: "error", message: "Já existe uma tentativa de pagamento em processamento. Aguarde alguns instantes." };
  }
  if ((previous?.length ?? 0) >= 5) {
    return { ok: false, status: "error", message: "Limite de tentativas atingido para este pedido. Fale conosco." };
  }
  if (order.payment_method === "credit_card" && !input.cardToken) {
    return { ok: false, status: "error", message: "Dados do cartão não recebidos." };
  }

  const { data: settingsRow } = await db.from("settings").select("value").eq("key", "payments").single();
  const pixMinutes = Number(settingsRow?.value?.pix_expires_minutes ?? 30);
  const idempotencyKey = `${order.id}:${(previous?.length ?? 0) + 1}`;

  const { data: payment, error: insErr } = await db.from("payments").insert({
    order_id: order.id, provider: "stone", environment: cfg.env, method: order.payment_method,
    status: "pending", amount_cents: order.total_cents, installments: order.installments, idempotency_key: idempotencyKey,
  }).select("id").single();
  if (insErr || !payment) {
    return { ok: false, status: "error", message: "Já existe uma tentativa de pagamento em andamento." };
  }

  const forPayment: OrderForPayment = { ...order, items: order.order_items } as unknown as OrderForPayment;
  const payload = buildOrderPayload(forPayment, order.payment_method === "pix"
    ? { method: "pix", expiresInSeconds: pixMinutes * 60 }
    : { method: "credit_card", cardToken: input.cardToken!, installments: order.installments, descriptor: statementDescriptor(settingsRow?.value?.statement_descriptor) });

  let parsed: ParsedCharge;
  try {
    const res = await api.createOrder(payload, idempotencyKey);
    parsed = parseProviderResponse(res);
    await db.from("payments").update(paymentRow(parsed, res)).eq("id", payment.id);
  } catch (e) {
    const err = e as StoneApiError;
    await db.from("payments").update({
      status: err.uncertain ? "pending" : "failed",
      failure_reason: err.uncertain ? "Resultado incerto: verificar na Stone (conciliação automática)" : "Requisição recusada pela API",
      raw: { error: err.message, status: err.status, body: err.body ?? null },
    }).eq("id", payment.id);
    console.error("Stone createOrder", err.status, JSON.stringify(err.body));
    return {
      ok: false, status: "error", paymentId: payment.id,
      message: err.uncertain
        ? "Não recebemos a confirmação do pagamento a tempo. Aguarde alguns minutos antes de tentar novamente — vamos verificar e atualizar seu pedido."
        : "Não foi possível processar o pagamento. Revise os dados e tente novamente.",
    };
  }

  await applyToOrder(order.id, parsed, "checkout");

  if (parsed.status === "failed") {
    return { ok: false, status: "failed", paymentId: payment.id, message: friendlyDecline(parsed) };
  }
  return {
    ok: true, status: parsed.status, paymentId: payment.id,
    pix: order.payment_method === "pix" ? { qrCode: parsed.pixQrCode, qrCodeUrl: parsed.pixQrCodeUrl, expiresAt: parsed.pixExpiresAt } : undefined,
  };
}

function paymentRow(p: ParsedCharge, raw: unknown) {
  return {
    provider_order_id: p.providerOrderId,
    provider_charge_id: p.providerChargeId,
    status: p.status,
    refunded_cents: p.refundedCents,
    pix_qr_code: p.pixQrCode,
    pix_qr_code_url: p.pixQrCodeUrl,
    pix_expires_at: p.pixExpiresAt,
    card_brand: p.cardBrand,
    card_last4: p.cardLast4,
    acquirer_message: p.acquirerMessage,
    acquirer_return_code: p.acquirerReturnCode,
    failure_reason: p.failureReason,
    raw: redact(raw),
  };
}

/** Remove do registro bruto qualquer campo de cartão além de marca/últimos dígitos. */
function redact(raw: unknown): unknown {
  return JSON.parse(JSON.stringify(raw ?? null, (k, v) =>
    ["number", "cvv", "card_token", "token", "first_six_digits", "holder_document"].includes(k) ? undefined : v));
}

/** Reflete o status do pagamento no pedido (idempotente). */
async function applyToOrder(orderId: string, p: ParsedCharge, source: string) {
  const db = createServiceClient();
  const { data: order } = await db.from("orders").select("status, total_cents").eq("id", orderId).single();
  if (!order) return;

  const transition = async (to: string, note: string) => {
    const { error } = await db.rpc("transition_order", { p_order_id: orderId, p_to: to, p_note: note, p_actor: null });
    if (error && !error.message.startsWith("TRANSICAO_INVALIDA")) throw error;
  };
  const note = (s: string) => db.from("order_status_history").insert({ order_id: orderId, status: order.status, note: s });

  if (p.status === "paid") {
    if (p.paidAmountCents !== null && p.paidAmountCents < order.total_cents) {
      await note(`Valor pago (${p.paidAmountCents}) menor que o total — análise manual necessária [${source}]`);
      return;
    }
    await transition("paid", `Pagamento confirmado pela Stone [${source}]`);
  } else if (p.status === "failed") {
    await note(`Pagamento recusado: ${p.acquirerMessage ?? "sem detalhe"} [${source}]`);
  } else if (p.status === "refunded") {
    if (["paid", "processing", "shipped", "delivered", "canceled"].includes(order.status)) await transition("refunded", `Estorno confirmado pela Stone [${source}]`);
  } else if (p.status === "canceled") {
    if (order.status === "pending_payment") await transition("canceled", `Cobrança cancelada/expirada na Stone [${source}]`);
    else if (["paid", "processing"].includes(order.status)) await transition("refunded", `Cobrança cancelada na Stone [${source}]`);
  } else if (p.status === "chargedback") {
    await note(`ATENÇÃO: chargeback registrado pela Stone [${source}]`);
  }
}

/**
 * Sincroniza um pagamento consultando a Stone (fonte da verdade).
 * Usado por webhook, conciliação agendada e pela página do pedido.
 */
export async function syncFromProvider(ref: { providerOrderId?: string | null; providerChargeId?: string | null }, source: string) {
  const { api } = client();
  const db = createServiceClient();
  const res = ref.providerChargeId ? await api.getCharge(ref.providerChargeId) : await api.getOrder(ref.providerOrderId!);
  const parsed = parseProviderResponse(res);

  let query = db.from("payments").select("id, order_id, status");
  query = parsed.providerChargeId
    ? query.eq("provider_charge_id", parsed.providerChargeId)
    : query.eq("provider_order_id", parsed.providerOrderId!);
  let { data: payment } = await query.maybeSingle();

  // Pagamento cuja resposta inicial se perdeu: localizar pelo order_id dos metadados
  if (!payment && parsed.metadataOrderId) {
    const { data } = await db.from("payments").select("id, order_id, status")
      .eq("order_id", parsed.metadataOrderId).is("provider_order_id", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
    payment = data;
  }
  if (!payment) throw new Error(`Pagamento não encontrado para ${parsed.providerChargeId ?? parsed.providerOrderId}`);

  await db.from("payments").update(paymentRow(parsed, res)).eq("id", payment.id);
  await applyToOrder(payment.order_id, parsed, source);
  return { paymentId: payment.id, orderId: payment.order_id, status: parsed.status };
}

/** Cancelamento/estorno total ou parcial, solicitado pelo painel. */
export async function refundPayment(paymentId: string, amountCents: number | undefined, actorId: string, reason: string) {
  const { api } = client();
  const db = createServiceClient();
  const { data: payment } = await db.from("payments").select("id, order_id, provider_charge_id, status, amount_cents, refunded_cents").eq("id", paymentId).single();
  if (!payment?.provider_charge_id) throw new Error("Pagamento sem cobrança na Stone.");
  if (!["paid", "authorized", "partially_refunded", "pending"].includes(payment.status)) throw new Error("Este pagamento não pode ser estornado.");
  const available = payment.amount_cents - payment.refunded_cents;
  if (amountCents !== undefined && (amountCents <= 0 || amountCents > available)) throw new Error("Valor de estorno inválido.");

  const { data: refund } = await db.from("refunds").insert({
    payment_id: payment.id, amount_cents: amountCents ?? available, reason, requested_by: actorId,
  }).select("id").single();

  try {
    const res = await api.cancelCharge(payment.provider_charge_id, amountCents, `refund:${refund!.id}`);
    const parsed = parseProviderResponse(res);
    await db.from("refunds").update({ status: "succeeded", provider_response: redact(res) }).eq("id", refund!.id);
    await db.from("payments").update(paymentRow(parsed, res)).eq("id", payment.id);
    await applyToOrder(payment.order_id, parsed, "painel");
    return parsed.status;
  } catch (e) {
    const err = e as StoneApiError;
    await db.from("refunds").update({ status: "failed", provider_response: { status: err.status, body: err.body ?? null } }).eq("id", refund!.id);
    throw new Error("A Stone não aceitou o estorno. Verifique o status da cobrança no painel Stone.");
  }
}

/**
 * Conciliação: pagamentos pendentes são confirmados consultando a Stone, mesmo que
 * um webhook tenha se perdido. Chamado pelo cron a cada hora.
 */
export async function reconcilePendingPayments(limit = 50) {
  const { api } = client();
  const db = createServiceClient();
  const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  const staleBefore = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const { data: pending } = await db.from("payments")
    .select("id, order_id, provider_order_id, provider_charge_id, created_at, orders(number)")
    .in("status", ["pending", "authorized"]).gte("created_at", since).lte("created_at", staleBefore).limit(limit);

  const results: { id: string; result: string }[] = [];
  for (const p of pending ?? []) {
    try {
      if (p.provider_order_id || p.provider_charge_id) {
        const r = await syncFromProvider({ providerOrderId: p.provider_order_id, providerChargeId: p.provider_charge_id }, "conciliação");
        results.push({ id: p.id, result: r.status });
        continue;
      }
      // Resposta da criação perdida: procura a cobrança pelo número do pedido
      const number = (p.orders as unknown as { number: number } | null)?.number;
      const list = number ? await api.listOrders({ code: String(number) }) : { data: [] };
      const found = (list.data ?? []).find((o) => (o.metadata as Record<string, string> | undefined)?.order_id === p.order_id);
      if (found) {
        const r = await syncFromProvider({ providerOrderId: String(found.id) }, "conciliação");
        results.push({ id: p.id, result: r.status });
      } else {
        await db.from("payments").update({ status: "failed", failure_reason: "Cobrança não localizada na Stone (não foi criada)" }).eq("id", p.id);
        results.push({ id: p.id, result: "failed" });
      }
    } catch (e) {
      results.push({ id: p.id, result: `erro: ${(e as Error).message}` });
    }
  }
  return results;
}
