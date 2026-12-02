import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdmin, canRole } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImages } from "@/components/admin/product-images";
import { loadLookups } from "../lookups";
import { deleteProduct } from "../actions";

export const metadata = { title: "Editar produto" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ criado?: string }> }) {
  const { supabase, role } = await requireAdmin("viewer");
  const { id } = await params;
  const { criado } = await searchParams;
  const { data: product } = await supabase.from("products").select("*, product_variants(*), product_images(id, path, alt, sort), product_compat(model_id)").eq("id", id).maybeSingle();
  if (!product) notFound();
  return (
    <>
      <PageHeader title={product.name} description={product.active ? "Publicado na loja" : "Rascunho — não aparece na loja"}
        action={<div className="flex gap-2">{product.active && <Link href={`/produto/${product.slug}`} target="_blank" className="btn-linha">Ver na loja</Link>}</div>} />
      {criado && <p className="mb-6 border-l-2 border-noir bg-white p-3 text-sm">Produto criado. Agora envie as fotos.</p>}
      <div className="grid gap-6 2xl:grid-cols-[1fr_420px]">
        <ProductForm lookups={await loadLookups(supabase)} product={product} readOnly={!canRole(role, "operator")} />
        <ProductImages productId={product.id} images={[...(product.product_images ?? [])].sort((a, b) => a.sort - b.sort)} readOnly={!canRole(role, "operator")} />
      </div>
      {canRole(role, "manager") && (
        <form action={deleteProduct} className="mt-10">
          <input type="hidden" name="id" value={product.id} />
          <button className="text-sm text-[#8A2416] underline underline-offset-4">Excluir produto (se já tiver vendas, ele será apenas despublicado)</button>
        </form>
      )}
    </>
  );
}
