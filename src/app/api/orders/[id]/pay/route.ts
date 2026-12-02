import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { sameOrigin } from "@/lib/request";
import { startPayment } from "@/lib/payments/service";

export const runtime = "nodejs";

/** Nova tentativa de pagamento de um pedido existente (ex.: cartão recusado ou Pix expirado). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Origem não permitida" }, { status: 403 });
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!(await rateLimit(`pay:${user.id}`, 6, 600))) return NextResponse.json({ error: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });

  // RLS garante que só o dono enxerga o pedido
  const { data: order } = await supabase.from("orders").select("id").eq("id", id).maybeSingle();
  if (!order) return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });

  const body = z.object({ cardToken: z.string().regex(/^token_[A-Za-z0-9]+$/).optional() }).safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });

  const result = await startPayment({ orderId: id, userId: user.id, cardToken: body.data.cardToken });
  return NextResponse.json({ payment: result }, { status: result.ok ? 200 : 402 });
}
