import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";

export type CategoryNode = { id: string; name: string; slug: string; sort: number; children: CategoryNode[] };

/** Árvore de categorias ativas (categoria → subcategorias), editável no painel. */
export const getCategoryTree = cache(async (): Promise<CategoryNode[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, name, slug, sort, parent_id").eq("active", true).order("sort");
  const rows = (data ?? []) as { id: string; name: string; slug: string; sort: number; parent_id: string | null }[];
  const roots = rows.filter((r) => !r.parent_id).map((r) => ({ ...r, children: [] as CategoryNode[] }));
  for (const r of rows) {
    const parent = roots.find((p) => p.id === r.parent_id);
    if (parent) parent.children.push({ ...r, children: [] });
  }
  return roots;
});

/** Atalhos de perfumaria que são filtros (gênero/origem), não categorias. */
export const PERFUME_SHORTCUTS: [string, string][] = [
  ["/produtos?categoria=perfumaria&genero=masculino", "Perfumes masculinos"],
  ["/produtos?categoria=perfumaria&genero=feminino", "Perfumes femininos"],
  ["/produtos?categoria=perfumaria&genero=unissex", "Perfumes unissex"],
  ["/produtos?categoria=perfumaria&origem=arabe", "Perfumes árabes"],
  ["/produtos?categoria=perfumaria&origem=importado", "Perfumes importados"],
];

export const OFFER_SHORTCUTS: [string, string][] = [
  ["/produtos?promocao=1", "Promoções"],
  ["/produtos?ordem=novidades", "Lançamentos"],
  ["/produtos?vendidos=1&ordem=mais-vendidos", "Mais vendidos"],
  ["/produtos?categoria=combos", "Combos de produtos"],
];
