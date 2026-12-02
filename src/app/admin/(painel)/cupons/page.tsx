import { requireAdmin } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { PageHeader, Card, Badge } from "@/components/admin/ui";
import { EntityForm, EditRow, type FieldDef } from "@/components/admin/crud";

export const metadata = { title: "Cupons" };

const fields: FieldDef[] = [
  { name: "code", label: "Código", required: true, placeholder: "BEMVINDO10" },
  { name: "type", label: "Tipo", type: "select", options: [["percent", "Percentual (%)"], ["fixed", "Valor fixo (R$)"], ["free_shipping", "Frete grátis"]] },
  { name: "value", label: "Valor (% ou R$)", placeholder: "10 ou 50,00" },
  { name: "min_order", label: "Pedido mínimo (R$)", type: "money" },
  { name: "max_discount", label: "Desconto máximo (R$)", type: "money" },
  { name: "max_uses", label: "Limite total de usos", type: "number" },
  { name: "per_customer_limit", label: "Usos por cliente", type: "number" },
  { name: "starts_at", label: "Início", type: "datetime-local" },
  { name: "ends_at", label: "Fim", type: "datetime-local" },
  { name: "description", label: "Descrição interna", span: 3 },
  { name: "first_purchase_only", label: "Somente primeira compra", type: "checkbox" },
  { name: "active", label: "Ativo", type: "checkbox" },
];

export default async function CouponsPage() {
  const { supabase } = await requireAdmin("manager");
  const { data } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
  const describe = (c: { type: string; value: number }) => c.type === "percent" ? `${c.value}%` : c.type === "fixed" ? formatBRL(c.value) : "frete grátis";
  return (
    <>
      <PageHeader title="Cupons" description="Os descontos são validados e calculados no servidor no momento do pedido." />
      <Card title="Novo cupom"><EntityForm entity="coupons" fields={fields} values={{ per_customer_limit: 1, first_purchase_only: false }} submitLabel="Criar cupom" /></Card>
      <ul className="mt-4 space-y-px">
        {(data ?? []).map((c) => (
          <EditRow key={c.id} entity="coupons" fields={fields}
            values={{ ...c, value: c.type === "fixed" ? (c.value / 100).toFixed(2).replace(".", ",") : c.type === "percent" ? String(c.value) : "", min_order: c.min_order_cents || null, max_discount: c.max_discount_cents }}
            summary={<><span className="font-display text-lg">{c.code}</span> <span className="text-sm text-pedra">— {describe(c)}{c.min_order_cents ? `, mínimo ${formatBRL(c.min_order_cents)}` : ""} — usado {c.uses}{c.max_uses ? `/${c.max_uses}` : ""}x</span> <Badge tone={c.active && (!c.ends_at || new Date(c.ends_at) > new Date()) ? "good" : "neutral"}>{c.active ? (c.ends_at && new Date(c.ends_at) < new Date() ? "expirado" : "ativo") : "inativo"}</Badge></>} />
        ))}
      </ul>
    </>
  );
}
