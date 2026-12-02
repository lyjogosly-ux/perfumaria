import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card } from "@/components/admin/ui";
import { PageEditor } from "@/components/admin/settings-forms";
import { DEFAULT_PAGES, PAGE_SLUGS } from "@/lib/pages";

export const metadata = { title: "Páginas institucionais" };

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const { supabase } = await requireAdmin("owner");
  const sp = await searchParams;
  const slug = PAGE_SLUGS.includes(sp.pagina as never) ? (sp.pagina as (typeof PAGE_SLUGS)[number]) : PAGE_SLUGS[0];
  const { data } = await supabase.from("settings").select("value").eq("key", `page:${slug}`).maybeSingle();
  const page = (data?.value as { title: string; body: string } | null) ?? DEFAULT_PAGES[slug];
  return (
    <>
      <PageHeader title="Páginas institucionais" description="Os textos padrão são um ponto de partida. Revise com seu contador ou advogado antes de publicar." />
      <nav className="mb-4 flex flex-wrap gap-1 text-sm">
        {PAGE_SLUGS.map((s) => <Link key={s} href={`/admin/conteudo?pagina=${s}`} className={`px-3 py-1.5 ${s === slug ? "bg-noir text-white" : "bg-white hover:bg-areia"}`}>{DEFAULT_PAGES[s].title}</Link>)}
      </nav>
      <Card><PageEditor key={slug} slug={slug} title={page.title} body={page.body} customized={!!data} /><Link href={`/${slug}`} target="_blank" className="link mt-4 inline-block text-sm">Ver página na loja</Link></Card>
    </>
  );
}
