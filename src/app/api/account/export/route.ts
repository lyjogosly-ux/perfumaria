import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** LGPD (art. 18, II): exportação dos dados pessoais do titular em JSON. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const [profile, addresses, orders, favorites] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("addresses").select("*"),
    supabase.from("orders").select("number, status, total_cents, created_at, shipping_address, order_items(product_name, volume_ml, quantity, total_cents)"),
    supabase.from("favorites").select("created_at, products(name)"),
  ]);
  const body = JSON.stringify({
    gerado_em: new Date().toISOString(),
    conta: { id: user.id, email: user.email, criada_em: user.created_at },
    perfil: profile.data, enderecos: addresses.data, pedidos: orders.data, favoritos: favorites.data,
  }, null, 2);
  return new NextResponse(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="meus-dados.json"' },
  });
}
