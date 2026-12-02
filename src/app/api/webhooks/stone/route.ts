import { NextResponse } from "next/server";
import { getStoneConfig } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";
import { verifyBasicAuth, verifyHmacSignature } from "@/lib/payments/webhook-auth";
import { syncFromProvider } from "@/lib/payments/service";

export const runtime = "nodejs";

/**
 * Webhook da Stone (pagamentos online).
 * Segurança em camadas:
 *  1) Basic Auth configurado no painel Stone (obrigatório);
 *  2) assinatura HMAC do corpo (opcional, STONE_WEBHOOK_VERIFY_SIGNATURE=true);
 *  3) o conteúdo do webhook NÃO é confiado: o status é sempre reconsultado na API da Stone;
 *  4) idempotência por id do evento (tabela webhook_events).
 */
export async function POST(req: Request) {
  const cfg = getStoneConfig();
  if (!cfg) return NextResponse.json({ error: "not configured" }, { status: 503 });

  const raw = await req.text();
  if (raw.length > 512_000) return NextResponse.json({ error: "payload too large" }, { status: 413 });

  const basicOk = verifyBasicAuth(req.headers.get("authorization"), cfg.webhookUser, cfg.webhookPassword);
  // Assinatura HMAC: só é exigida se você confirmar com a Stone que ela é enviada (STONE_WEBHOOK_VERIFY_SIGNATURE=true)
  const sig = process.env.STONE_WEBHOOK_VERIFY_SIGNATURE === "true"
    ? verifyHmacSignature(raw, req.headers.get("x-hub-signature-256") ?? req.headers.get("x-hub-signature"), cfg.secretKey) === true
    : null;
  const authValid = basicOk && sig !== false;

  let event: { id?: string; type?: string; data?: Record<string, unknown> };
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }

  // Requisições sem autenticação válida são descartadas sem gravar nada
  if (!authValid) {
    console.warn("Webhook Stone rejeitado", { type: event.type, basicOk, sig });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = createServiceClient();
  const eventId = String(event.id ?? `noid:${Date.now()}:${Math.random()}`);
  const { data: stored, error: insErr } = await db.from("webhook_events").insert({
    provider: "stone", event_id: eventId, event_type: event.type ?? null, payload: event, auth_valid: true,
  }).select("id").single();

  let rowId = stored?.id;
  if (insErr) {
    // Evento repetido: se já processado, apenas confirma
    const { data: prev } = await db.from("webhook_events").select("id, processed_at").eq("provider", "stone").eq("event_id", eventId).single();
    if (prev?.processed_at) return NextResponse.json({ ok: true, duplicate: true });
    rowId = prev?.id;
  }

  const data = event.data ?? {};
  const type = event.type ?? "";
  const isCharge = type.startsWith("charge.");
  const providerChargeId = isCharge ? (data.id as string | undefined) : ((data.charges as { id: string }[] | undefined)?.[0]?.id);
  const providerOrderId = isCharge ? ((data.order as { id?: string } | undefined)?.id) : (data.id as string | undefined);

  if (!providerChargeId && !providerOrderId) {
    await db.from("webhook_events").update({ processed_at: new Date().toISOString(), error: "evento sem referência de cobrança" }).eq("id", rowId);
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    await syncFromProvider({ providerChargeId, providerOrderId }, `webhook ${type}`);
    await db.from("webhook_events").update({ processed_at: new Date().toISOString(), error: null }).eq("id", rowId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    await db.from("webhook_events").update({ error: (e as Error).message }).eq("id", rowId);
    // 500 faz a Stone reenviar o evento depois
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
