import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { paymentsEnabled, syncFromProvider } from "@/lib/payments/service";

export const runtime = "nodejs";

/** Consulta de status para a página do pedido (polling do Pix). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const { data: order } = await supabase.from("orders").select("id, status").eq("id", id).maybeSingle();
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  // Se ainda pendente, consulta a Stone no máximo 1x a cada 20s por pedido (rede de segurança caso o webhook atrase)
  if (order.status === "pending_payment" && paymentsEnabled() && (await rateLimit(`sync:${id}`, 1, 20))) {
    const { data: p } = await supabase.from("payments").select("provider_order_id, provider_charge_id")
      .eq("order_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (p?.provider_order_id || p?.provider_charge_id) {
      await syncFromProvider({ providerOrderId: p.provider_order_id, providerChargeId: p.provider_charge_id }, "consulta do cliente").catch(() => null);
    }
  }
  const { data: fresh } = await supabase.from("orders").select("status").eq("id", id).single();
  return NextResponse.json({ status: fresh?.status ?? order.status });
}
