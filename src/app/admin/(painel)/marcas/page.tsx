import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card } from "@/components/admin/ui";
import { EntityForm, EditRow, type FieldDef } from "@/components/admin/crud";
import { ORIGIN_LABEL } from "@/lib/status";

export const metadata = { title: "Marcas e categorias" };

const brandFields: FieldDef[] = [
  { name: "name", label: "Nome da marca", required: true, span: 2 },
  { name: "origin", label: "Origem", type: "select", options: [["", "—"], ["importado", "Importado"], ["arabe", "Árabe"], ["nacional", "Nacional"]] },
  { name: "description", label: "Descrição", type: "textarea", span: 3 },
  { name: "active", label: "Ativa", type: "checkbox" },
];
const catFieldsFor = (roots: { id: string; name: string }[]): FieldDef[] => [
  { name: "name", label: "Nome", required: true, span: 2 },
  { name: "sort", label: "Ordem no menu", type: "number" },
  { name: "parent_id", label: "Dentro de (deixe vazio para categoria principal)", type: "select", options: [["", "— categoria principal —"], ...roots.map((r) => [r.id, r.name] as [string, string])], span: 2 },
  { name: "slug", label: "Endereço (opcional)" },
  { name: "active", label: "Ativa", type: "checkbox" },
];
const famFields: FieldDef[] = [{ name: "name", label: "Nome", required: true, span: 2 }, { name: "sort", label: "Ordem", type: "number" }, { name: "description", label: "Descrição", type: "textarea", span: 3 }];

export default async function BrandsPage() {
  const { supabase } = await requireAdmin("manager");
  const [b, c, f] = await Promise.all([
    supabase.from("brands").select("*").order("name"),
    supabase.from("categories").select("*").order("sort"),
    supabase.from("olfactory_families").select("*").order("sort"),
  ]);
  const all = (c.data ?? []) as { id: string; name: string; slug: string; parent_id: string | null; active: boolean; sort: number }[];
  const roots = all.filter((x) => !x.parent_id);
  const catFields = catFieldsFor(roots);
  const ordered = roots.flatMap((r) => [r, ...all.filter((x) => x.parent_id === r.id)]);
  return (
    <>
      <PageHeader title="Marcas e categorias" description="As categorias principais formam o menu da loja; as subcategorias aparecem dentro delas." />
      <div className="grid gap-8 2xl:grid-cols-2">
        <section>
          <Card title="Nova marca"><EntityForm entity="brands" fields={brandFields} submitLabel="Adicionar marca" /></Card>
          <ul className="mt-3 space-y-px">{(b.data ?? []).map((x) => <EditRow key={x.id} entity="brands" fields={brandFields} values={x} summary={<>{x.name} <span className="text-sm text-pedra">{x.origin ? ORIGIN_LABEL[x.origin] : ""}{!x.active && " — inativa"}</span></>} />)}</ul>
        </section>
        <section className="space-y-8">
          <div>
            <Card title="Nova família olfativa"><EntityForm entity="olfactory_families" fields={famFields} submitLabel="Adicionar família" /></Card>
            <ul className="mt-3 space-y-px">{(f.data ?? []).map((x) => <EditRow key={x.id} entity="olfactory_families" fields={famFields} values={x} summary={x.name} />)}</ul>
          </div>
          <div>
            <Card title="Nova categoria ou subcategoria"><EntityForm entity="categories" fields={catFields} submitLabel="Adicionar" /></Card>
            <ul className="mt-3 space-y-px">{ordered.map((x) => <EditRow key={x.id} entity="categories" fields={catFields} values={x} summary={<span className={x.parent_id ? "pl-6 text-sm" : "font-medium"}>{x.parent_id ? "↳ " : ""}{x.name}{!x.active && <span className="text-pedra"> — inativa</span>}</span>} />)}</ul>
          </div>
        </section>
      </div>
    </>
  );
}
