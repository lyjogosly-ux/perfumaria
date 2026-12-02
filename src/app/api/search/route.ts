import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ suggestions: [] });
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_suggest", { p_q: q });
  return NextResponse.json({ suggestions: data ?? [] }, { headers: { "Cache-Control": "public, s-maxage=60" } });
}
