import { NextResponse } from "next/server";
import { requireAdmin, AdminAuthError } from "@/lib/auth";
import { toCSV } from "@/lib/csv";
import { audit } from "@/lib/audit";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/status";

export const runtime = "nodejs";
const cents = (v: number | null | undefined) => (v == null ? "" : (v / 100).toFixed(2).replace(".", ","));
const dt = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");

export async function GET(req: Request) {
  let ctx;
  try { ctx = await requireAdmin("manager", { api: true }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: e instanceof AdminAuthError ? e.status : 401 }); }
  const { supabase, user } = ctx;

  const url = new URL(req.url);
  const type = url.searchParams.get("tipo") ?? "pedidos";
  const from = url.searchParams.get("de") ? new Date(url.searchParams.get("de")!).toISOString() : new Date(Date.now() - 30 * 864e5).toISOString();
  const to = url.searchParams.get("ate") ? new Date(url.searchParams.get("ate") + "T23:59:59-03:00").toISOString() : new Date().toISOString();

  let csv = "";
  if (type === "pedidos") {
    const { data } = await supabase.from("orders").select("*").gte("created_at", from).lte("created_at", to).order("created_at");
    csv = toCSV((data ?? []).map((o) => ({
      numero: o.number, data: dt(o.created_at), status: ORDER_STATUS_LABEL[o.status], cliente: o.customer?.name, email: o.customer?.email,
      cpf: o.customer?.cpf, pagamento: o.payment_method === "pix" ? "Pix" : "Cartão", parcelas: o.installments,
      subtotal: cents(o.subtotal_cents), desconto: cents(o.discount_cents), frete: cents(o.shipping_cents), total: cents(o.total_cents),
      cupom: o.coupon_code, cidade: o.shipping_address?.city, uf: o.shipping_address?.state, rastreio: o.tracking_code, pago_em: dt(o.paid_at),
    })));
  } else if (type === "itens") {
    const { data } = await supabase.from("order_items").select("*, orders!inner(number, status, created_at)").gte("orders.created_at", from).lte("orders.created_at", to);
    csv = toCSV((data ?? []).map((i) => ({
      pedido: i.orders.number, data: dt(i.orders.created_at), status: ORDER_STATUS_LABEL[i.orders.status], sku: i.sku,
      produto: i.product_name, marca: i.brand_name, volume_ml: i.volume_ml, quantidade: i.quantity, unitario: cents(i.unit_price_cents), total: cents(i.total_cents),
    })));
  } else if (type === "pagamentos") {
    const { data } = await supabase.from("payments").select("id, method, status, environment, amount_cents, refunded_cents, installments, card_brand, card_last4, provider_order_id, provider_charge_id, failure_reason, created_at, orders(number)").gte("created_at", from).lte("created_at", to).order("created_at");
    csv = toCSV((data ?? []).map((p) => ({
      pedido: p.orders?.number, data: dt(p.created_at), metodo: p.method, status: PAYMENT_STATUS_LABEL[p.status], ambiente: p.environment,
      valor: cents(p.amount_cents), estornado: cents(p.refunded_cents), parcelas: p.installments, bandeira: p.card_brand, final_cartao: p.card_last4,
      id_pedido_stone: p.provider_order_id, id_cobranca_stone: p.provider_charge_id, motivo_recusa: p.failure_reason,
    })));
  } else if (type === "clientes") {
    const { data } = await supabase.from("profiles").select("id, full_name, phone, marketing_consent, created_at").order("created_at");
    csv = toCSV((data ?? []).map((c) => ({ id: c.id, nome: c.full_name, telefone: c.phone, aceita_marketing: c.marketing_consent ? "sim" : "não", cadastro: dt(c.created_at) })));
  } else if (type === "estoque") {
    const { data } = await supabase.from("product_variants").select("sku, volume_ml, stock, low_stock_threshold, price_cents, promo_price_cents, active, products(name, brands(name))").order("sku");
    csv = toCSV((data ?? []).map((v) => {
      const p = v.products as unknown as { name: string; brands: { name: string } | null };
      return { sku: v.sku, produto: p?.name, marca: p?.brands?.name, volume_ml: v.volume_ml, estoque: v.stock, minimo: v.low_stock_threshold, preco: cents(v.price_cents), promocional: cents(v.promo_price_cents), ativo: v.active ? "sim" : "não" };
    }));
  } else {
    return NextResponse.json({ error: "Tipo de relatório inválido" }, { status: 400 });
  }

  await audit(user.id, "export", "report", type, { from, to });
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
