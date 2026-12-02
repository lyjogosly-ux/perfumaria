import { notFound } from "next/navigation";
import { requireAdmin, canRole } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { formatCEP, formatCPF, formatPhone } from "@/lib/br";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/status";
import { PageHeader, Card, Table, Td, Badge, statusTone } from "@/components/admin/ui";
import { StatusForm, TrackingForm, RefundForm } from "@/components/admin/order-forms";

export const metadata = { title: "Pedido" };

export default async function OrderAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, role } = await requireAdmin("viewer");
  const { id } = await params;
  const { data: o } = await supabase.from("orders").select("*, order_items(*), order_status_history(*), order_notes(notes), payments(id, method, status, amount_cents, refunded_cents, installments, card_brand, card_last4, environment, provider_charge_id, failure_reason, acquirer_message, created_at)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const a = o.shipping_address;
  const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const payments = [...o.payments].sort((x, y) => y.created_at.localeCompare(x.created_at));

  return (
    <>
      <PageHeader title={`Pedido nº ${o.number}`} description={`Criado em ${dt(o.created_at)}`} action={<Badge tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Badge>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card title="Itens">
            <Table head={["Produto", "SKU", "Qtd.", "Unitário", "Total"]}>
              {o.order_items.map((i: { id: string; product_name: string; brand_name: string | null; variant_label: string | null; sku: string; quantity: number; unit_price_cents: number; total_cents: number }) => (
                <tr key={i.id}><Td>{i.product_name}{i.brand_name ? ` — ${i.brand_name}` : ""} {i.variant_label ?? ""}</Td><Td>{i.sku}</Td><Td>{i.quantity}</Td><Td className="preco">{formatBRL(i.unit_price_cents)}</Td><Td className="preco">{formatBRL(i.total_cents)}</Td></tr>
              ))}
            </Table>
            <dl className="preco mt-4 grid max-w-xs grid-cols-2 gap-1 text-sm">
              <dt className="text-pedra">Subtotal</dt><dd className="text-right">{formatBRL(o.subtotal_cents)}</dd>
              <dt className="text-pedra">Descontos{o.coupon_code ? ` (${o.coupon_code})` : ""}</dt><dd className="text-right">− {formatBRL(o.discount_cents)}</dd>
              <dt className="text-pedra">Frete ({o.shipping_name})</dt><dd className="text-right">{formatBRL(o.shipping_cents)}</dd>
              <dt>Total</dt><dd className="text-right">{formatBRL(o.total_cents)}</dd>
            </dl>
          </Card>

          <Card title="Pagamentos (Stone)">
            <Table head={["Data", "Forma", "Valor", "Status", "Detalhes"]} empty={!payments.length}>
              {payments.map((p) => (
                <tr key={p.id}>
                  <Td className="preco whitespace-nowrap">{dt(p.created_at)}</Td>
                  <Td>{p.method === "pix" ? "Pix" : `Cartão ${p.installments}x${p.card_brand ? ` ${p.card_brand}` : ""}${p.card_last4 ? ` final ${p.card_last4}` : ""}`}<br /><span className="text-xs text-pedra">{p.environment}</span></Td>
                  <Td className="preco">{formatBRL(p.amount_cents)}{p.refunded_cents > 0 && <><br /><span className="text-xs">estornado {formatBRL(p.refunded_cents)}</span></>}</Td>
                  <Td><Badge tone={statusTone(p.status)}>{PAYMENT_STATUS_LABEL[p.status]}</Badge></Td>
                  <Td className="text-xs text-pedra">{p.provider_charge_id && <>Cobrança {p.provider_charge_id}<br /></>}{p.failure_reason ?? p.acquirer_message}</Td>
                </tr>
              ))}
            </Table>
            {canRole(role, "manager") && payments.filter((p) => ["paid", "partially_refunded"].includes(p.status)).map((p) => (
              <RefundForm key={p.id} paymentId={p.id} orderId={o.id} availableCents={p.amount_cents - p.refunded_cents} />
            ))}
          </Card>

          <Card title="Histórico">
            <ol className="space-y-2 text-sm">
              {[...o.order_status_history].sort((x, y) => x.created_at.localeCompare(y.created_at)).map((h: { id: number; status: string; note: string | null; created_at: string }) => (
                <li key={h.id} className="grid grid-cols-[130px_150px_1fr] gap-3"><span className="preco text-pedra">{dt(h.created_at)}</span><span>{ORDER_STATUS_LABEL[h.status]}</span><span className="text-pedra">{h.note}</span></li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Cliente">
            <p>{o.customer.name}</p>
            <p className="text-sm text-pedra">{o.customer.email}<br />CPF {formatCPF(o.customer.cpf ?? "")}<br />{formatPhone(o.customer.phone ?? "")}</p>
            {o.customer.phone && <a className="link mt-2 inline-block text-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${o.customer.phone}`}>Abrir WhatsApp</a>}
          </Card>
          <Card title="Entrega">
            <p className="text-sm">{a.recipient}<br />{a.street}, {a.number}{a.complement ? `, ${a.complement}` : ""}<br />{a.district}, {a.city}/{a.state} — CEP {formatCEP(a.cep)}</p>
            {canRole(role, "operator") ? <TrackingForm id={o.id} tracking={o.tracking_code} carrier={o.carrier} notes={(o.order_notes as { notes: string | null } | null)?.notes ?? null} canShip={["paid", "processing"].includes(o.status)} /> : o.tracking_code && <p className="mt-3">Rastreio: {o.tracking_code}</p>}
          </Card>
          {canRole(role, "operator") && <Card title="Alterar status"><StatusForm id={o.id} status={o.status} /></Card>}
        </div>
      </div>
    </>
  );
}
