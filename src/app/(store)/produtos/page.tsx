import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCategoryTree } from "@/lib/catalog";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";
import { CatalogFilters } from "@/components/store/catalog-filters";
import { GENDER_LABEL, ORIGIN_LABEL } from "@/lib/status";

type SP = Record<string, string | undefined>;
const PER_PAGE = 24;
const GENDER_PLURAL: Record<string, string> = { feminino: "femininos", masculino: "masculinos", unissex: "unissex" };
const ORIGIN_PLURAL: Record<string, string> = { importado: "importados", arabe: "árabes", nacional: "nacionais" };
const list = (v?: string) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30) : null);
const int = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null);

async function titleFor(sp: SP) {
  if (sp.q) return `Resultados para “${sp.q}”`;
  if (sp.promocao === "1") return "Promoções";
  if (sp.vendidos === "1") return "Mais vendidos";
  if (sp.ordem === "novidades" && !sp.categoria) return "Lançamentos";
  const tree = await getCategoryTree();
  const cats = list(sp.categoria) ?? [];
  let name: string | null = null;
  for (const root of tree) {
    if (cats.includes(root.slug)) name = root.name;
    const child = root.children.find((c) => cats.includes(c.slug));
    if (child) name = `${child.name} — ${root.name}`;
  }
  if (sp.genero || sp.origem) return ["Perfumes", sp.genero && GENDER_PLURAL[sp.genero], sp.origem && ORIGIN_PLURAL[sp.origem]].filter(Boolean).join(" ");
  return name ?? "Todos os produtos";
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  return { title: await titleFor(await searchParams) };
}

export default async function CatalogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, int(sp.pagina) ?? 1);
  const supabase = await createClient();
  const cats = list(sp.categoria);

  const [{ data }, brands, families, models, colors, tree, title] = await Promise.all([
    supabase.rpc("catalog_search", {
      p_q: sp.q?.slice(0, 80) ?? null,
      p_gender: sp.genero && sp.genero in GENDER_LABEL ? sp.genero : null,
      p_origin: sp.origem && sp.origem in ORIGIN_LABEL ? sp.origem : null,
      p_brands: list(sp.marca),
      p_families: list(sp.familia),
      p_categories: cats,
      p_models: list(sp.modelo),
      p_compat: sp.compat === "apple" || sp.compat === "samsung" ? sp.compat : null,
      p_colors: list(sp.cor),
      p_volume: int(sp.volume),
      p_min_cents: int(sp.min) !== null ? int(sp.min)! * 100 : null,
      p_max_cents: int(sp.max) !== null ? int(sp.max)! * 100 - 1 : null, // faixa: mínimo incluído, máximo excluído
      p_in_stock: sp.estoque === "1",
      p_on_sale: sp.promocao === "1",
      p_only_sold: sp.vendidos === "1",
      p_sort: ["relevancia", "menor-preco", "maior-preco", "novidades", "nome", "mais-vendidos"].includes(sp.ordem ?? "") ? sp.ordem : "relevancia",
      p_limit: PER_PAGE,
      p_offset: (page - 1) * PER_PAGE,
    }),
    supabase.from("brands").select("name, slug").eq("active", true).order("name"),
    supabase.from("olfactory_families").select("name, slug").order("sort"),
    supabase.from("phone_models").select("name, slug, brand").eq("active", true).order("brand").order("sort"),
    supabase.from("product_variants").select("color").not("color", "is", null).eq("active", true),
    getCategoryTree(),
    titleFor(sp),
  ]);
  const result = (data as { total: number; items: CatalogItem[] } | null) ?? { total: 0, items: [] };
  const pages = Math.ceil(result.total / PER_PAGE);
  const colorList = [...new Set((colors.data ?? []).map((c: { color: string }) => c.color))].sort();
  const isPerfumeContext = !!(sp.genero || sp.origem || sp.familia || cats?.some((c) => ["perfumaria", "perfumes", "kits-de-perfumes", "miniaturas"].includes(c)));
  const isPhoneContext = !!(sp.modelo || sp.compat || cats?.some((c) => c.startsWith("iphone") || c.startsWith("samsung") || c.startsWith("acessorios")));

  const pageHref = (n: number) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    params.set("pagina", String(n));
    return `/produtos?${params}`;
  };

  return (
    <div className="container-x py-10">
      <nav aria-label="Trilha" className="text-sm text-pedra"><Link href="/" className="hover:text-noir">Início</Link> / <Link href="/produtos" className="hover:text-noir">Produtos</Link></nav>
      <h1 className="mt-2 text-d-2">{title}</h1>
      <p className="mt-2 text-pedra">{result.total} {result.total === 1 ? "produto" : "produtos"}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[270px_1fr]">
        <Suspense fallback={<aside />}>
          <CatalogFilters
            tree={tree.map((r) => ({ name: r.name, slug: r.slug, children: r.children.map((c) => ({ name: c.name, slug: c.slug })) }))}
            brands={brands.data ?? []} families={families.data ?? []} models={models.data ?? []} colors={colorList}
            showPerfume={isPerfumeContext || !isPhoneContext} showPhone={isPhoneContext || !isPerfumeContext}
          />
        </Suspense>
        <div>
          {result.items.length === 0 ? (
            <div className="border border-noir/10 bg-linho p-10">
              <h2 className="text-d-3">Nenhum produto com esses filtros</h2>
              <p className="mt-2 text-pedra">Remova algum filtro ou busque por outra palavra, como o modelo do seu celular ou uma nota olfativa.</p>
              <Link href="/produtos" className="btn-noir mt-6">Limpar filtros</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
              {result.items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-14 flex flex-wrap justify-center gap-2" aria-label="Paginação">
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
