import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NotesPyramid } from "@/components/store/notes-pyramid";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";
import { BannerCarousel, ShowcaseBanners, type Banner } from "@/components/store/banners";

const PYRAMID_LINKS: Parameters<typeof NotesPyramid>[0]["tiers"] = [
  { label: "Saída", notes: ["Cítricos", "aromáticos"], hint: "o que você sente primeiro", href: "/perfumes?familia=citrico,aromatico,aquatico" },
  { label: "Coração", notes: ["Florais", "chipres", "gourmands"], hint: "a personalidade da fragrância", href: "/perfumes?familia=floral,chipre,gourmand" },
  { label: "Fundo", notes: ["Amadeirados", "ambarados", "oud", "couro"], hint: "o que fica na pele por horas", href: "/perfumes?familia=amadeirado,oriental,oud,couro" },
];

export default async function Home() {
  const supabase = await createClient();
  const [banners, featured, latest, counts] = await Promise.all([
    supabase.from("banners").select("id, placement, title, subtitle, cta_label, cta_url, image_path, image_mobile_path").in("placement", ["hero", "vitrine"]).order("sort"),
    supabase.rpc("catalog_search", { p_sort: "relevancia", p_limit: 8 }),
    supabase.rpc("catalog_search", { p_sort: "novidades", p_limit: 4 }),
    supabase.from("catalog_products").select("origin"),
  ]);
  const hero = (banners.data ?? []).filter((b) => b.placement === "hero" && b.image_path) as Banner[];
  const showcase = (banners.data ?? []).filter((b) => b.placement === "vitrine") as Banner[];
  const featuredItems = ((featured.data as { items: CatalogItem[] } | null)?.items ?? []);
  const latestItems = ((latest.data as { items: CatalogItem[] } | null)?.items ?? []);
  const byOrigin = (o: string) => (counts.data ?? []).filter((r) => r.origin === o).length;

  return (
    <>
      {hero.length > 0 && <BannerCarousel banners={hero} />}

      <section className={hero.length ? "mt-20" : ""}>
        <div className="grid lg:grid-cols-[1fr_1.05fr]">
          <div className="container-x flex flex-col justify-center py-16 lg:max-w-none lg:py-24 lg:pl-[max(2rem,calc((100vw-1320px)/2+2rem))]">
            {hero.length ? (
              <h2 className="text-d-2">Escolha pela nota que você ama</h2>
            ) : (
              <h1 className="text-d-1">Escolha pela nota que você ama</h1>
            )}
            <p className="mt-6 max-w-md text-lg text-pedra">
              Todo perfume se revela em três tempos. Comece pelo frescor da saída, pelo coração da fragrância ou pelo fundo que permanece na pele.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/perfumes" className="btn-noir">Ver todos os perfumes</Link>
              <Link href="/perfumes?promocao=1" className="btn-linha">Promoções</Link>
            </div>
          </div>
          <div className="bg-noir px-5 py-14 sm:px-12 lg:py-20">
            <NotesPyramid tiers={PYRAMID_LINKS} animate dark />
            <p className="mt-6 text-center text-sm text-areia/70">Toque em uma camada para ver os perfumes dessa família olfativa.</p>
          </div>
        </div>
      </section>

      <section className="container-x mt-24" aria-labelledby="origem">
        <h2 id="origem" className="text-d-3">Por origem</h2>
        <ul className="mt-8 divide-y divide-noir/15 border-y border-noir/15">
          {[
            { slug: "arabe", name: "Árabes", text: "Oud, âmbar, rosa e especiarias com projeção marcante." },
            { slug: "importado", name: "Importados", text: "As grandes casas da perfumaria internacional." },
            { slug: "nacional", name: "Nacionais", text: "Perfumaria brasileira, da floral à amadeirada." },
          ].map((o) => (
            <li key={o.slug}>
              <Link href={`/perfumes?origem=${o.slug}`} className="group grid items-baseline gap-2 py-7 sm:grid-cols-[1fr_1.2fr_auto] sm:gap-8">
                <span className="font-display text-4xl transition-colors group-hover:text-ouro-escuro sm:text-5xl">{o.name}</span>
                <span className="text-pedra">{o.text}</span>
                <span className="preco text-sm text-pedra">{byOrigin(o.slug)} perfumes</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {featuredItems.length > 0 && (
        <section className="container-x mt-24" aria-labelledby="destaques">
          <div className="flex items-end justify-between gap-4">
            <h2 id="destaques" className="text-d-3">Em destaque</h2>
            <Link href="/perfumes" className="link text-sm">Ver catálogo completo</Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4">
            {featuredItems.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}
          </div>
        </section>
      )}

      <ShowcaseBanners banners={showcase} />

      {latestItems.length > 0 && (
        <section className="container-x mt-24" aria-labelledby="novidades">
          <h2 id="novidades" className="text-d-3">Chegaram agora</h2>
          <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4">
            {latestItems.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {featuredItems.length === 0 && (
        <section className="container-x mt-24 border border-noir/10 bg-linho p-10 text-center">
          <h2 className="text-d-3">O catálogo está sendo preparado</h2>
          <p className="mx-auto mt-3 max-w-md text-pedra">Os perfumes aparecem aqui assim que forem publicados no painel administrativo.</p>
        </section>
      )}

      <section className="mt-24 bg-linho">
        <div className="container-x grid gap-px py-16 sm:grid-cols-3">
          {[["feminino", "Femininos"], ["masculino", "Masculinos"], ["unissex", "Unissex"]].map(([slug, label]) => (
            <Link key={slug} href={`/perfumes?genero=${slug}`} className="group py-6 text-center">
              <span className="font-display text-4xl group-hover:text-ouro-escuro">{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
