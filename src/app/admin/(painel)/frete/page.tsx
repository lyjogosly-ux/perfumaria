import { requireAdmin } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { formatCEP } from "@/lib/br";
import { PageHeader, Card, Badge } from "@/components/admin/ui";
import { EntityForm, EditRow, type FieldDef } from "@/components/admin/crud";

export const metadata = { title: "Frete" };

const fields: FieldDef[] = [
  { name: "name", label: "Nome exibido ao cliente", required: true, placeholder: "Expresso — Grande SP", span: 2 },
  { name: "sort", label: "Ordem", type: "number" },
  { name: "cep_start", label: "CEP inicial", required: true, placeholder: "01000-000" },
  { name: "cep_end", label: "CEP final", required: true, placeholder: "09999-999" },
  { name: "price", label: "Preço (R$)", type: "money", required: true },
  { name: "extra", label: "Adicional por item extra (R$)", type: "money" },
  { name: "free_above", label: "Grátis acima de (R$)", type: "money" },
  { name: "days_min", label: "Prazo mínimo (dias úteis)", type: "number" },
  { name: "days_max", label: "Prazo máximo (dias úteis)", type: "number" },
  { name: "active", label: "Ativa", type: "checkbox" },
];

export default async function ShippingPage() {
  const { supabase } = await requireAdmin("manager");
  const { data } = await supabase.from("shipping_rules").select("*").order("sort").order("cep_start");
  return (
    <>
      <PageHeader title="Frete" description="Tabela própria por faixa de CEP. Quando várias faixas cobrem o mesmo CEP, o cliente recebe a opção mais barata. CEPs fora das faixas não podem finalizar a compra." />
      <Card title="Nova faixa"><EntityForm entity="shipping_rules" fields={fields} values={{ days_min: 2, days_max: 7 }} submitLabel="Adicionar faixa" /></Card>
      {!data?.length && <p className="mt-4 border-l-2 border-ouro bg-white p-3 text-sm">Nenhuma faixa cadastrada: o checkout fica bloqueado até você cadastrar pelo menos uma. Para atender o Brasil inteiro, crie uma faixa de 01000-000 a 99999-999.</p>}
      <ul className="mt-4 space-y-px">
        {(data ?? []).map((r) => (
          <EditRow key={r.id} entity="shipping_rules" fields={fields}
            values={{ ...r, price: r.price_cents, extra: r.price_per_extra_item_cents || null, free_above: r.free_above_cents, cep_start: formatCEP(r.cep_start), cep_end: formatCEP(r.cep_end) }}
            summary={<>{r.name} <span className="text-sm text-pedra">— CEP {formatCEP(r.cep_start)} a {formatCEP(r.cep_end)} — {formatBRL(r.price_cents)}{r.free_above_cents ? `, grátis acima de ${formatBRL(r.free_above_cents)}` : ""} — {r.days_min} a {r.days_max} dias</span> {!r.active && <Badge>inativa</Badge>}</>} />
        ))}
      </ul>
    </>
  );
}
