import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getPublicSettings } from "@/lib/settings";
import { publicImageUrl } from "@/lib/storage";
import { GENDER_LABEL, ORIGIN_LABEL } from "@/lib/status";
import { NotesPyramid } from "@/components/store/notes-pyramid";
import { Gallery } from "@/components/store/gallery";
import { BuyBox } from "@/components/store/buy-box";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";

async function load(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("products")
    .select("*, brands(name, slug), olfactory_families(name, slug), product_images(path, alt, sort), product_variants(id, volume_ml, sku, price_cents, promo_price_cents, promo_ends_at, stock, active)")
    .eq("slug", slug).eq("active", true).maybeSingle();
  return { supabase, product: data };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { product } = await load((await params).slug);
  if (!product) return {};
  const img = publicImageUrl(product.product_images?.[0]?.path);
  return {
    title: product.seo_title ?? `${product.name}${product.brands ? ` — ${product.brands.name}` : ""}`,
    description: product.seo_description ?? product.short_description ?? undefined,
    openGraph: img ? { images: [img] } : undefined,
    alternates: { canonical: `/perfume/${product.slug}` },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { supabase, product } = await load((await params).slug);
  if (!product) notFound();
  const settings = await getPublicSettings();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: fav } = user ? await supabase.from("favorites").select("product_id").eq("product_id", product.id).maybeSingle() : { data: null };

  const now = Date.now();
  const variants = (product.product_variants ?? []).filter((v: { active: boolean }) => v.active)
    .sort((a: { volume_ml: number }, b: { volume_ml: number }) => a.volume_ml - b.volume_ml)
    .map((v: { id: string; volume_ml: number; sku: string; price_cents: number; promo_price_cents: number | null; promo_ends_at: string | null; stock: number }) => ({
      id: v.id, volumeMl: v.volume_ml, sku: v.sku, listCents: v.price_cents, stock: v.stock,
      priceCents: v.promo_price_cents && (!v.promo_ends_at || new Date(v.promo_ends_at).getTime() > now) ? v.promo_price_cents : v.price_cents,
    }));
  const images = [...(product.product_images ?? [])].sort((a: { sort: number }, b: { sort: number }) => a.sort - b.sort);

  const { data: related } = product.olfactory_families
    ? await supabase.rpc("catalog_search", { p_families: [product.olfactory_families.slug], p_limit: 5 })
    : { data: null };
  const relatedItems = ((related as { items: CatalogItem[] } | null)?.items ?? []).filter((p) => p.id !== product.id).slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: product.name,
    description: product.short_description ?? undefined, image: images.map((i: { path: string }) => publicImageUrl(i.path)),
    brand: product.brands ? { "@type": "Brand", name: product.brands.name } : undefined,
    offers: variants.map((v: { sku: string; priceCents: number; stock: number }) => ({
      "@type": "Offer", sku: v.sku, priceCurrency: "BRL", price: (v.priceCents / 100).toFixed(2),
      availability: v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })),
  };

  const details: [string, string | null][] = [
    ["Família olfativa", product.olfactory_families?.name ?? null],
    ["Para quem", GENDER_LABEL[product.gender]],
    ["Origem", ORIGIN_LABEL[product.origin]],
    ["Concentração", product.concentration],
    ["Perfumista", product.perfumer],
    ["Lançamento", product.launch_year ? String(product.launch_year) : null],
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-x pt-6">
        <nav aria-label="Trilha" className="text-sm text-pedra">
          <Link href="/perfumes" className="hover:text-noir">Perfumes</Link>
          {product.brands && <> <span aria-hidden>/</span> <Link href={`/perfumes?marca=${product.brands.slug}`} className="hover:text-noir">{product.brands.name}</Link></>}
        </nav>
      </div>
      <div className="container-x mt-6 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <Gallery images={images} name={product.name} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          {product.brands && <Link href={`/perfumes?marca=${product.brands.slug}`} className="text-pedra hover:text-noir">{product.brands.name}</Link>}
          <h1 className="mt-1 text-d-2">{product.name}</h1>
          {product.concentration && <p className="mt-2 text-pedra">{product.concentration}</p>}
          {product.short_description && <p className="mt-6 max-w-prose text-lg leading-relaxed">{product.short_description}</p>}
          <BuyBox
            productId={product.id} productName={product.name} variants={variants} initialFavorite={!!fav} loggedIn={!!user}
            payments={settings.payments}
          />
        </div>
      </div>

      <section className="container-x mt-24 grid gap-12 lg:grid-cols-[1fr_1.1fr]" aria-labelledby="notas">
        <div>
          <h2 id="notas" className="text-d-3">Notas olfativas</h2>
          <p className="mt-3 max-w-md text-pedra">Como a fragrância evolui na pele, das notas de saída às de fundo.</p>
          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-noir/15 pt-8">
            {details.filter(([, v]) => v).map(([k, v]) => (
              <div key={k}><dt className="text-sm text-pedra">{k}</dt><dd className="mt-0.5">{v}</dd></div>
            ))}
          </dl>
        </div>
        <NotesPyramid tiers={[
          { label: "Saída", notes: product.top_notes ?? [] },
          { label: "Coração", notes: product.heart_notes ?? [] },
          { label: "Fundo", notes: product.base_notes ?? [] },
        ]} />
      </section>

      {product.description && (
        <section className="container-x mt-20">
          <h2 className="text-d-3">Sobre o perfume</h2>
          <div className="mt-6 max-w-prose whitespace-pre-line text-[1.05rem] leading-[1.75]">{product.description}</div>
        </section>
      )}

      {relatedItems.length > 0 && (
        <section className="container-x mt-24">
          <h2 className="text-d-3">Da mesma família olfativa</h2>
          <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4">
            {relatedItems.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>
      )}
    </>
  );
}
