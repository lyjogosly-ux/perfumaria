import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getPublicSettings, whatsappLink } from "@/lib/settings";
import { paymentsEnabled } from "@/lib/payments/service";
import { NotesPyramid } from "@/components/store/notes-pyramid";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";
import { BannerCarousel, ShowcaseBanners, type Banner } from "@/components/store/banners";
import { DefaultHero } from "@/components/store/hero";
import { TrustSection } from "@/components/store/trust";
import { CategoryIcon } from "@/components/store/category-icon";

const FEATURED_CATEGORIES: { href: string; label: string; icon: Parameters<typeof CategoryIcon>[0]["name"] }[] = [
  { href: "/produtos?categoria=perfumaria&genero=masculino", label: "Perfumes masculinos", icon: "perfume" },
  { href: "/produtos?categoria=perfumaria&genero=feminino", label: "Perfumes femininos", icon: "perfume" },
  { href: "/produtos?categoria=perfumaria&origem=arabe", label: "Perfumes árabes", icon: "drop" },
  { href: "/produtos?categoria=iphone-capinhas", label: "Capinhas iPhone", icon: "case" },
  { href: "/produtos?categoria=samsung-capinhas", label: "Capinhas Samsung", icon: "case" },
  { href: "/produtos?categoria=iphone-carregadores", label: "Carregadores", icon: "charger" },
  { href: "/produtos?categoria=fones-bluetooth", label: "Fones Bluetooth", icon: "headphones" },
  { href: "/produtos?categoria=caixas-de-som", label: "Caixas de som", icon: "speaker" },
  { href: "/produtos?categoria=carregadores-portateis", label: "Power banks", icon: "battery" },
  { href: "/produtos?categoria=combos", label: "Combos", icon: "gift" },
];

export default async function Home() {
  const supabase = await createClient();
  const s = await getPublicSettings();
  const items = (r: { data: unknown }) => ((r.data as { items: CatalogItem[] } | null)?.items ?? []);
  const [banners, offers, latest, best, featured] = await Promise.all([
    supabase.from("banners").select("id, placement, title, subtitle, cta_label, cta_url, image_path, image_mobile_path").in("placement", ["hero", "vitrine"]).order("sort"),
    supabase.rpc("catalog_search", { p_on_sale: true, p_in_stock: true, p_limit: 8 }),
    supabase.rpc("catalog_search", { p_sort: "novidades", p_limit: 8 }),
    supabase.rpc("catalog_search", { p_only_sold: true, p_sort: "mais-vendidos", p_limit: 8 }),
    supabase.rpc("catalog_search", { p_sort: "relevancia", p_limit: 8 }),
  ]);
  const hero = (banners.data ?? []).filter((b: { placement: string; image_path: string | null }) => b.placement === "hero" && b.image_path) as Banner[];
  const showcase = (banners.data ?? []).filter((b: { placement: string }) => b.placement === "vitrine") as Banner[];
  const recommended = items(featured).filter((p) => !items(offers).some((o) => o.id === p.id)).slice(0, 8);

  return (
    <>
      {hero.length > 0 ? <BannerCarousel banners={hero} /> : <DefaultHero />}

      <section className="container-x mt-14" aria-labelledby="categorias">
        <h2 id="categorias" className="text-d-3">Categorias em destaque</h2>
        <ul className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-10">
          {FEATURED_CATEGORIES.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="group flex flex-col items-center gap-2 text-center">
                <span className="grid aspect-square w-full max-w-[96px] place-items-center rounded-full border border-noir/10 bg-linho text-noir transition-colors group-hover:border-ouro group-hover:bg-noir group-hover:text-ouro-claro">
                  <CategoryIcon name={c.icon} />
                </span>
                <span className="text-xs leading-tight sm:text-sm">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Shelf id="ofertas" title="Ofertas" href="/produtos?promocao=1" items={items(offers)} />
      <Shelf id="lancamentos" title="Lançamentos" href="/produtos?ordem=novidades" items={items(latest)} />
      <Shelf id="mais-vendidos" title="Mais vendidos" href="/produtos?vendidos=1&ordem=mais-vendidos" items={items(best)} />

      <ShowcaseBanners banners={showcase} />

      <section className="mt-20 bg-noir">
        <div className="container-x grid items-center gap-10 py-16 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="text-d-2 text-white">Escolha o perfume pela nota que você ama</h2>
            <p className="mt-4 max-w-md text-areia">Todo perfume se revela em três tempos. Comece pelo frescor da saída, pelo coração da fragrância ou pelo fundo que permanece na pele.</p>
            <Link href="/produtos?categoria=perfumaria" className="btn-ouro mt-8">Ver perfumaria</Link>
          </div>
          <NotesPyramid dark tiers={[
            { label: "Saída", notes: ["Cítricos", "aromáticos"], hint: "o que você sente primeiro", href: "/produtos?familia=citrico,aromatico,aquatico" },
            { label: "Coração", notes: ["Florais", "chipres", "gourmands"], hint: "a personalidade da fragrância", href: "/produtos?familia=floral,chipre,gourmand" },
            { label: "Fundo", notes: ["Amadeirados", "ambarados", "oud", "couro"], hint: "o que fica na pele por horas", href: "/produtos?familia=amadeirado,oriental,oud,couro" },
          ]} />
        </div>
      </section>

      <Shelf id="recomendados" title="Recomendados para você" href="/produtos" items={recommended} />

      <div className="mt-20"><TrustSection paymentsActive={paymentsEnabled()} cnpj={s.company.cnpj} hasWhatsApp={!!whatsappLink(s.whatsapp)} /></div>
    </>
  );
}

function Shelf({ id, title, href, items }: { id: string; title: string; href: string; items: CatalogItem[] }) {
  if (!items.length) return null;
  return (
    <section className="container-x mt-16" aria-labelledby={id}>
      <div className="flex items-end justify-between gap-4 border-b border-noir/10 pb-3">
        <h2 id={id} className="text-d-3">{title}</h2>
        <Link href={href} className="link text-sm">Ver todos</Link>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
        {items.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}
      </div>
    </section>
  );
}
