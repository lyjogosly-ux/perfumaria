import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { contactSchema, firstError } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Origem não permitida" }, { status: 403 });
  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 3600))) return NextResponse.json({ error: "Muitas mensagens enviadas. Tente mais tarde." }, { status: 429 });
  const parsed = contactSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const data = { ...parsed.data };
  delete data.website;
  await createServiceClient().from("contact_messages").insert(data);
  return NextResponse.json({ ok: true });
}
