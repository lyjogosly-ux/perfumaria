import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { loadLookups } from "../lookups";

export const metadata = { title: "Novo produto" };

export default async function NewProduct() {
  const { supabase } = await requireAdmin("operator");
  return (
    <>
      <PageHeader title="Novo produto" description="Salve para depois enviar as fotos. O produto só aparece na loja quando marcado como publicado." />
      <ProductForm lookups={await loadLookups(supabase)} />
    </>
  );
}
