import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductCard, type CatalogItem } from "@/components/store/product-card";

export const metadata = { title: "Favoritos" };

export default async function FavoritesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return (
      <div className="container-x py-20">
        <h1 className="text-d-2">Favoritos</h1>
        <p className="mt-4 max-w-md text-pedra">Entre na sua conta para salvar perfumes e encontrá-los depois em qualquer dispositivo.</p>
        <Link href="/entrar?next=/favoritos" className="btn-noir mt-8">Entrar</Link>
      </div>
    );
  }
  const { data: favs } = await supabase.from("favorites").select("product_id").order("created_at", { ascending: false });
  const ids = (favs ?? []).map((f) => f.product_id);
  const { data } = ids.length
    ? await supabase.from("catalog_products").select("id, name, slug, brand_name, concentration, min_price_cents, min_list_price_cents, total_stock, volumes, cover_path").in("id", ids)
    : { data: [] };
  const items: CatalogItem[] = (data ?? []).map((p) => ({ ...p, in_stock: p.total_stock > 0 }));
  return (
    <div className="container-x py-12">
      <h1 className="text-d-2">Favoritos</h1>
      {items.length === 0 ? (
        <div className="mt-8"><p className="text-pedra">Você ainda não salvou nenhum perfume. Use o coração na página do produto para guardar os que quiser.</p><Link href="/perfumes" className="btn-noir mt-6">Explorar perfumes</Link></div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}
