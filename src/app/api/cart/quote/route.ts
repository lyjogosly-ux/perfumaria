import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { quoteSchema, firstError } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { onlyDigits } from "@/lib/br";

export const runtime = "nodejs";

/**
 * Recalcula o carrinho com preços e estoque atuais do banco.
 * É só uma prévia: o valor cobrado é recalculado em create_order.
 */
export async function POST(req: Request) {
  if (!(await rateLimit(`quote:${await clientIp()}`, 120, 60))) return NextResponse.json({ error: "Muitas requisições" }, { status: 429 });
  const parsed = quoteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { items, cep, coupon } = parsed.data;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: variants } = await supabase.from("product_variants")
    .select("id, volume_ml, color, option_label, sku, price_cents, promo_price_cents, promo_ends_at, stock, active, products!inner(id, name, slug, active, product_type, brands(name), product_images(path, sort))")
    .in("id", items.map((i) => i.variantId));

  const now = Date.now();
  const lines = items.map((i) => {
    const v = variants?.find((x) => x.id === i.variantId);
    if (!v) return { variantId: i.variantId, available: false, quantity: i.quantity, message: "Item indisponível" };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = v.products as any;
    const promo = v.promo_price_cents && (!v.promo_ends_at || new Date(v.promo_ends_at).getTime() > now) ? v.promo_price_cents : null;
    const unit = promo ?? v.price_cents;
    const qty = Math.min(i.quantity, Math.max(v.stock, 0));
    const images = [...(p.product_images ?? [])].sort((a: { sort: number }, b: { sort: number }) => a.sort - b.sort);
    return {
      variantId: v.id, available: v.active && p.active && v.stock > 0, quantity: qty, requested: i.quantity,
      stock: v.stock, name: p.name, slug: p.slug, brand: p.brands?.name ?? null, volumeMl: v.volume_ml, label: [v.volume_ml ? `${v.volume_ml} ml` : null, v.color, v.option_label].filter(Boolean).join(" · ") || null, productType: p.product_type, sku: v.sku,
      unitCents: unit, listCents: v.price_cents, totalCents: unit * qty, image: images[0]?.path ?? null,
      message: v.stock < i.quantity ? (v.stock > 0 ? `Apenas ${v.stock} em estoque` : "Esgotado") : null,
    };
  });

  const valid = lines.filter((l) => l.available && l.quantity > 0);
  const subtotal = valid.reduce((a, l) => a + (l.totalCents ?? 0), 0);
  const itemCount = valid.reduce((a, l) => a + l.quantity, 0);

  const db = createServiceClient();
  let couponResult: { code: string; discountCents: number; freeShipping: boolean; error: string | null } | null = null;
  if (coupon) {
    const { data } = await db.rpc("evaluate_coupon", { p_code: coupon, p_user_id: user?.id ?? null, p_subtotal_cents: subtotal });
    const c = data?.[0];
    couponResult = c ? { code: c.code, discountCents: c.error ? 0 : c.discount_cents, freeShipping: !c.error && c.free_shipping, error: c.error } : null;
  }
  const discount = couponResult?.discountCents ?? 0;

  let shipping: { name: string; priceCents: number; daysMin: number; daysMax: number } | null = null;
  let shippingError: string | null = null;
  if (cep && onlyDigits(cep).length === 8) {
    const { data } = await supabase.rpc("quote_shipping", { p_cep: cep, p_subtotal_cents: subtotal - discount, p_item_count: itemCount });
    const s = data?.[0];
    if (s) shipping = { name: s.name, priceCents: couponResult?.freeShipping ? 0 : s.price_cents, daysMin: s.days_min, daysMax: s.days_max };
    else shippingError = "Ainda não entregamos neste CEP.";
  }

  const { data: pay } = await supabase.from("settings").select("value").eq("key", "payments").single();
  return NextResponse.json({
    lines, subtotalCents: subtotal, discountCents: discount, coupon: couponResult,
    shipping, shippingError, totalCents: subtotal - discount + (shipping?.priceCents ?? 0),
    payments: pay?.value ?? null, loggedIn: !!user,
  });
}
