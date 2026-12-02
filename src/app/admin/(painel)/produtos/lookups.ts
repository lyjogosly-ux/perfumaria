import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadLookups(supabase: SupabaseClient) {
  const [b, c, f] = await Promise.all([
    supabase.from("brands").select("id, name").order("name"),
    supabase.from("categories").select("id, name").order("sort"),
    supabase.from("olfactory_families").select("id, name").order("sort"),
  ]);
  return { brands: b.data ?? [], categories: c.data ?? [], families: f.data ?? [] };
}
export type Lookups = Awaited<ReturnType<typeof loadLookups>>;
