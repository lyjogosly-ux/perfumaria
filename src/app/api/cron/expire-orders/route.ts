import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { cronAuthorized } from "../auth";

export const runtime = "nodejs";

/** Cancela pedidos sem pagamento após o prazo e devolve o estoque. */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await createServiceClient().rpc("expire_pending_orders");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expired: data });
}
