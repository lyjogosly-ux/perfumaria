import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicSettings } from "@/lib/settings";
import { DEFAULT_PAGES, PAGE_SLUGS, fillPage, toBlocks, type PageSlug } from "@/lib/pages";


async function load(slug: PageSlug) {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("value").eq("key", `page:${slug}`).maybeSingle();
  return (data?.value as { title: string; body: string } | null) ?? DEFAULT_PAGES[slug];
}

export async function generateMetadata({ params }: { params: Promise<{ pagina: PageSlug }> }): Promise<Metadata> {
  const { pagina } = await params;
  return PAGE_SLUGS.includes(pagina) ? { title: (await load(pagina)).title } : {};
}

export default async function InstitutionalPage({ params }: { params: Promise<{ pagina: PageSlug }> }) {
  const { pagina } = await params;
  if (!PAGE_SLUGS.includes(pagina)) notFound();
  const [page, s] = await Promise.all([load(pagina), getPublicSettings()]);
  const body = fillPage(page.body, { loja: s.store.name, razao_social: s.company.legal_name, cnpj: s.company.cnpj, endereco: s.company.address, email: s.company.email });
  return (
    <article className="container-x py-16">
      <h1 className="text-d-2">{page.title}</h1>
      <div className="mt-10 max-w-prose space-y-5 text-[1.05rem] leading-[1.75]">
        {toBlocks(body).map((b, i) => b.type === "h2"
          ? <h2 key={i} id={b.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")} className="scroll-mt-40 pt-6 font-display text-2xl">{b.text}</h2>
          : <p key={i} className="whitespace-pre-line">{b.text}</p>)}
      </div>
    </article>
  );
}
