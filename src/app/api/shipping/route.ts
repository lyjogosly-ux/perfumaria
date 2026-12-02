import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { onlyDigits } from "@/lib/br";

export const runtime = "nodejs";

/** Simulação de frete na página do produto. */
export async function GET(req: Request) {
  if (!(await rateLimit(`ship:${await clientIp()}`, 60, 60))) return NextResponse.json({ error: "Muitas requisições" }, { status: 429 });
  const url = new URL(req.url);
  const cep = onlyDigits(url.searchParams.get("cep"));
  const subtotal = Math.max(0, Number(url.searchParams.get("subtotal") ?? 0) | 0);
  if (cep.length !== 8) return NextResponse.json({ error: "CEP inválido" }, { status: 400 });
  const supabase = await createClient();
  const { data } = await supabase.rpc("quote_shipping", { p_cep: cep, p_subtotal_cents: subtotal, p_item_count: 1 });
  if (!data?.length) return NextResponse.json({ options: [], message: "Ainda não entregamos neste CEP." });
  return NextResponse.json({
    options: data.slice(0, 3).map((s: { name: string; price_cents: number; days_min: number; days_max: number }) => ({
      name: s.name, priceCents: s.price_cents, daysMin: s.days_min, daysMax: s.days_max,
    })),
  });
}
