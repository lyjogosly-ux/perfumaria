import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card } from "@/components/admin/ui";
import { EntityForm, EditRow, type FieldDef } from "@/components/admin/crud";

export const metadata = { title: "Modelos de celular" };

const fields: FieldDef[] = [
  { name: "brand", label: "Fabricante", type: "select", options: [["Apple", "Apple"], ["Samsung", "Samsung"], ["Motorola", "Motorola"], ["Xiaomi", "Xiaomi"], ["Outros", "Outros"]] },
  { name: "name", label: "Modelo", required: true, placeholder: "iPhone 16 Pro" },
  { name: "sort", label: "Ordem", type: "number" },
  { name: "active", label: "Ativo", type: "checkbox" },
];

export default async function ModelsPage() {
  const { supabase } = await requireAdmin("manager");
  const { data } = await supabase.from("phone_models").select("*").order("brand").order("sort");
  return (
    <>
      <PageHeader title="Modelos de celular" description="Usados no filtro de compatibilidade da loja e no cadastro de acessórios." />
      <Card title="Novo modelo"><EntityForm entity="phone_models" fields={fields} submitLabel="Adicionar modelo" /></Card>
      <ul className="mt-4 space-y-px">
        {(data ?? []).map((m) => <EditRow key={m.id} entity="phone_models" fields={fields} values={m} summary={<>{m.name} <span className="text-sm text-pedra">— {m.brand}{!m.active && ", inativo"}</span></>} />)}
      </ul>
    </>
  );
}
