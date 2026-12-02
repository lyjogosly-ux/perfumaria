import { NextResponse } from "next/server";
import { paymentsEnabled, reconcilePendingPayments } from "@/lib/payments/service";
import { cronAuthorized } from "../auth";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Conciliação de pagamentos pendentes com a Stone (cobre webhooks perdidos). */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!paymentsEnabled()) return NextResponse.json({ skipped: "pagamentos não configurados" });
  return NextResponse.json({ results: await reconcilePendingPayments() });
}
