import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadLookups(supabase: SupabaseClient) {
  const [b, c, f, m] = await Promise.all([
    supabase.from("brands").select("id, name").order("name"),
    supabase.from("categories").select("id, name, parent_id, sort").order("sort"),
    supabase.from("olfactory_families").select("id, name").order("sort"),
    supabase.from("phone_models").select("id, name, brand").order("brand").order("sort"),
  ]);
  const cats = (c.data ?? []) as { id: string; name: string; parent_id: string | null }[];
  // Lista "Categoria — Subcategoria" para o seletor
  const categories = cats.filter((x) => !x.parent_id).flatMap((root) => [
    { id: root.id, name: root.name },
    ...cats.filter((x) => x.parent_id === root.id).map((x) => ({ id: x.id, name: `${root.name} — ${x.name}` })),
  ]);
  return { brands: b.data ?? [], categories, families: f.data ?? [], models: (m.data ?? []) as { id: string; name: string; brand: string }[] };
}
export type Lookups = Awaited<ReturnType<typeof loadLookups>>;
