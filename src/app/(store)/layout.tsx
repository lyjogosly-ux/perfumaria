import type { Metadata } from "next";
import { CartProvider } from "@/components/store/cart-context";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { WhatsAppButton } from "@/components/store/whatsapp";
import { getPublicSettings, whatsappLink } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getPublicSettings();
  return { title: { default: `${s.store.name} — perfumes importados, árabes e nacionais`, template: `%s | ${s.store.name}` } };
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const s = await getPublicSettings();
  const supabase = await createClient();
  const [{ data: { user } }, { data: strip }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("banners").select("id, title, cta_url").eq("placement", "faixa").order("sort").limit(1).maybeSingle(),
  ]);
  return (
    <CartProvider>
      {strip && (
        <div className="bg-noir py-2 text-center text-sm text-areia">
          {strip.cta_url ? <a href={strip.cta_url} className="hover:text-ouro-claro">{strip.title}</a> : strip.title}
        </div>
      )}
      <Header storeName={s.store.name} loggedIn={!!user} />
      <main id="conteudo">{children}</main>
      <Footer s={s} />
      <WhatsAppButton href={whatsappLink(s.whatsapp)} />
    </CartProvider>
  );
}
