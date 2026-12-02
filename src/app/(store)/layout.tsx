import type { Metadata } from "next";
import { CartProvider } from "@/components/store/cart-context";
import { Header, type NavGroup } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { WhatsAppButton } from "@/components/store/whatsapp";
import { getPublicSettings, whatsappLink } from "@/lib/settings";
import { getCategoryTree, PERFUME_SHORTCUTS, OFFER_SHORTCUTS } from "@/lib/catalog";
import { paymentsEnabled } from "@/lib/payments/service";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getPublicSettings();
  return {
    title: { default: `${s.store.name} — perfumes, acessórios para celular e importados`, template: `%s | ${s.store.name}` },
    description: s.store.tagline ?? undefined,
  };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [s, tree] = await Promise.all([getPublicSettings(), getCategoryTree()]);
  const supabase = await createClient();
  const [{ data: { user } }, { data: strip }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("banners").select("id, title, cta_url").eq("placement", "faixa").order("sort").limit(1).maybeSingle(),
  ]);
  const wa = whatsappLink(s.whatsapp);

  // Menu montado a partir das categorias do painel
  const nav: NavGroup[] = tree.map((root) => ({
    label: root.slug === "acessorios-iphone" ? "iPhone" : root.slug === "acessorios-samsung" ? "Samsung" : root.slug === "acessorios-gerais" ? "Acessórios" : root.name,
    href: `/produtos?categoria=${root.slug}`,
    links: [
      ...(root.slug === "perfumaria" ? PERFUME_SHORTCUTS : []),
      ...(root.slug === "ofertas" ? OFFER_SHORTCUTS.filter(([h]) => !h.includes("combos")) : []),
      ...root.children.map((c) => [`/produtos?categoria=${c.slug}`, c.slug === "combos" ? "Combos de produtos" : c.name] as [string, string]),
    ],
  }));

  return (
    <CartProvider>
      {strip && (
        <div className="bg-ouro py-2 text-center text-sm text-noir">
          {strip.cta_url ? <a href={strip.cta_url} className="hover:underline">{strip.title}</a> : strip.title}
        </div>
      )}
      <Header loggedIn={!!user} nav={nav} whatsapp={wa} phone={s.company.phone} />
      <main id="conteudo">{children}</main>
      <Footer s={s} whatsapp={wa} paymentsActive={paymentsEnabled()} />
      <WhatsAppButton href={wa} />
    </CartProvider>
  );
}
