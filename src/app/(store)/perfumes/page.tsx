import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";
import { CatalogFilters } from "@/components/store/catalog-filters";
import { GENDER_LABEL, ORIGIN_LABEL } from "@/lib/status";

type SP = Record<string, string | undefined>;
const PER_PAGE = 24;
const GENDER_PLURAL: Record<string, string> = { feminino: "femininos", masculino: "masculinos", unissex: "unissex" };
const ORIGIN_PLURAL: Record<string, string> = { importado: "importados", arabe: "árabes", nacional: "nacionais" };
const list = (v?: string) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20) : null);
const int = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null);

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams;
  const parts = [sp.genero && GENDER_PLURAL[sp.genero], sp.origem && ORIGIN_PLURAL[sp.origem]].filter(Boolean);
  return { title: sp.q ? `Busca: ${sp.q}` : ["Perfumes", ...parts].join(" ") };
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, int(sp.pagina) ?? 1);
  const supabase = await createClient();

  const [{ data }, brands, families] = await Promise.all([
    supabase.rpc("catalog_search", {
      p_q: sp.q?.slice(0, 80) ?? null,
      p_gender: sp.genero && sp.genero in GENDER_LABEL ? sp.genero : null,
      p_origin: sp.origem && sp.origem in ORIGIN_LABEL ? sp.origem : null,
      p_brands: list(sp.marca),
      p_families: list(sp.familia),
      p_volume: int(sp.volume),
      p_min_cents: int(sp.min) !== null ? int(sp.min)! * 100 : null,
      p_max_cents: int(sp.max) !== null ? int(sp.max)! * 100 : null,
      p_in_stock: sp.estoque === "1",
      p_on_sale: sp.promocao === "1",
      p_sort: ["relevancia", "menor-preco", "maior-preco", "novidades", "nome"].includes(sp.ordem ?? "") ? sp.ordem : "relevancia",
      p_limit: PER_PAGE,
      p_offset: (page - 1) * PER_PAGE,
    }),
    supabase.from("brands").select("name, slug").eq("active", true).order("name"),
    supabase.from("olfactory_families").select("name, slug").order("sort"),
  ]);
  const result = (data as { total: number; items: CatalogItem[] } | null) ?? { total: 0, items: [] };
  const pages = Math.ceil(result.total / PER_PAGE);

  const title = sp.q ? `Resultados para “${sp.q}”`
    : ["Perfumes", sp.genero && GENDER_PLURAL[sp.genero], sp.origem && ORIGIN_PLURAL[sp.origem]].filter(Boolean).join(" ");

  const pageHref = (n: number) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    params.set("pagina", String(n));
    return `/perfumes?${params}`;
  };

  return (
    <div className="container-x py-12">
      <h1 className="text-d-2">{title}</h1>
      <p className="mt-2 text-pedra">{result.total} {result.total === 1 ? "perfume" : "perfumes"}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[260px_1fr]">
        <Suspense fallback={<aside />}><CatalogFilters brands={brands.data ?? []} families={families.data ?? []} /></Suspense>
        <div>
          {result.items.length === 0 ? (
            <div className="border border-noir/10 bg-linho p-10">
              <h2 className="text-d-3">Nenhum perfume com esses filtros</h2>
              <p className="mt-2 text-pedra">Remova algum filtro ou tente outra palavra na busca, como uma nota (baunilha, oud, bergamota).</p>
              <Link href="/perfumes" className="btn-noir mt-6">Limpar filtros</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3">
              {result.items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 3} />)}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-16 flex justify-center gap-2" aria-label="Paginação">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={pageHref(n)} aria-current={n === page ? "page" : undefined}
                  className={`grid h-10 w-10 place-items-center border ${n === page ? "border-noir bg-noir text-white" : "border-noir/20 hover:border-noir"}`}>{n}</Link>
              ))}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
