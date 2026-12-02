import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { checkoutSchema, firstError } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, sameOrigin } from "@/lib/request";
import { friendlyOrderError } from "@/lib/order-errors";
import { paymentsEnabled, startPayment } from "@/lib/payments/service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Origem não permitida" }, { status: 403 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta para finalizar a compra." }, { status: 401 });
  if (!user.email_confirmed_at) return NextResponse.json({ error: "Confirme seu e-mail antes de finalizar a compra." }, { status: 403 });

  const ip = await clientIp();
  if (!(await rateLimit(`checkout:user:${user.id}`, 8, 600)) || !(await rateLimit(`checkout:ip:${ip}`, 30, 600))) {
    return NextResponse.json({ error: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  }

  // Sem gateway configurado não criamos pedido (evita reservar estoque sem poder cobrar)
  if (!paymentsEnabled()) {
    return NextResponse.json({ error: "Pagamentos em configuração. Fale conosco pelo WhatsApp para concluir sua compra." }, { status: 503 });
  }

  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const d = parsed.data;

  const db = createServiceClient();
  const { data: settings } = await db.from("settings").select("value").eq("key", "payments").single();
  const pixMinutes = Number(settings?.value?.pix_expires_minutes ?? 30);

  const { data: orderId, error } = await db.rpc("create_order", {
    p_user_id: user.id,
    p_customer: { name: d.customer.name, email: user.email, cpf: d.customer.cpf, phone: d.customer.phone },
    p_address: d.address,
    p_items: d.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_coupon_code: d.coupon || null,
    p_payment_method: d.paymentMethod,
    p_installments: d.paymentMethod === "pix" ? 1 : d.installments,
    p_idempotency_key: `${user.id}:${d.idempotencyKey}`,
    // cartão: segura o estoque por 30 min para novas tentativas; Pix: validade do QR + margem
    p_expires_minutes: d.paymentMethod === "pix" ? pixMinutes + 5 : 30,
  });
  if (error || !orderId) {
    return NextResponse.json({ error: friendlyOrderError(error?.message) }, { status: 422 });
  }

  // Dados do cliente para próximas compras (opcional)
  await supabase.from("profiles").update({ full_name: d.customer.name, cpf: d.customer.cpf, phone: d.customer.phone }).eq("id", user.id);
  if (d.saveAddress) {
    const { count } = await supabase.from("addresses").select("id", { count: "exact", head: true });
    await supabase.from("addresses").insert({ ...d.address, user_id: user.id, label: "Entrega", is_default: !count });
  }

  try {
    const result = await startPayment({ orderId, userId: user.id, cardToken: d.cardToken });
    return NextResponse.json({ orderId, payment: result }, { status: result.ok ? 200 : 402 });
  } catch (e) {
    console.error("checkout startPayment", e);
    return NextResponse.json({ orderId, payment: { ok: false, status: "error", message: "Pedido criado, mas o pagamento não pôde ser iniciado. Tente novamente na página do pedido." } }, { status: 502 });
  }
}
