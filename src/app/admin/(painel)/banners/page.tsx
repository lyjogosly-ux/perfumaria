import Image from "next/image";
import { requireAdmin } from "@/lib/auth";
import { publicImageUrl } from "@/lib/storage";
import { PageHeader, Card, Badge } from "@/components/admin/ui";
import { EntityForm, EditRow, type FieldDef } from "@/components/admin/crud";

export const metadata = { title: "Banners" };

const fields: FieldDef[] = [
  { name: "placement", label: "Posição", type: "select", options: [["hero", "Topo da página inicial (carrossel)"], ["vitrine", "Vitrine no meio da página inicial"], ["faixa", "Faixa de aviso acima do menu"]] },
  { name: "title", label: "Título", required: true, span: 2 },
  { name: "subtitle", label: "Texto de apoio", span: 3 },
  { name: "cta_label", label: "Texto do botão", placeholder: "Ver coleção" },
  { name: "cta_url", label: "Link", placeholder: "/perfumes?origem=arabe", span: 2 },
  { name: "image", label: "Imagem para computador", type: "file", hint: "Topo: 2400×1200 px. Vitrine: 1600×1280 px.", span: 2 },
  { name: "image_mobile", label: "Imagem para celular (opcional)", type: "file", hint: "1080×1350 px" },
  { name: "sort", label: "Ordem", type: "number" },
  { name: "starts_at", label: "Exibir a partir de", type: "datetime-local" },
  { name: "ends_at", label: "Exibir até", type: "datetime-local" },
  { name: "active", label: "Ativo", type: "checkbox" },
];
const PL: Record<string, string> = { hero: "Topo", vitrine: "Vitrine", faixa: "Faixa" };

export default async function BannersPage() {
  const { supabase } = await requireAdmin("operator");
  const { data } = await supabase.from("banners").select("*").order("placement").order("sort");
  return (
    <>
      <PageHeader title="Banners" description="Sem banner de topo, a página inicial mostra a pirâmide olfativa como destaque." />
      <Card title="Novo banner"><EntityForm entity="banners" fields={fields} submitLabel="Adicionar banner" /></Card>
      <ul className="mt-4 space-y-px">
        {(data ?? []).map((b) => (
          <EditRow key={b.id} entity="banners" fields={fields} values={b} summary={
            <div className="flex items-center gap-4">
              <div className="relative h-14 w-24 shrink-0 bg-linho">{b.image_path && <Image src={publicImageUrl(b.image_path, "banners")!} alt="" fill sizes="96px" className="object-cover" />}</div>
              <div><p>{b.title}</p><p className="text-sm text-pedra">{PL[b.placement]} — ordem {b.sort} <Badge tone={b.active ? "good" : "neutral"}>{b.active ? "ativo" : "inativo"}</Badge></p></div>
            </div>
          } />
        ))}
      </ul>
    </>
  );
}
