import Link from "next/link";
import { requireAdmin, canRole } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { PAYMENT_STATUS_LABEL } from "@/lib/status";
import { PageHeader, Card, Table, Td, Badge, statusTone, Pager } from "@/components/admin/ui";

export const metadata = { title: "Pagamentos" };
const PER = 50;

export default async function PaymentsAdmin({ searchParams }: { searchParams: Promise<{ status?: string; p?: string }> }) {
  const { supabase, role } = await requireAdmin("viewer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  let q = supabase.from("payments").select("id, method, status, amount_cents, refunded_cents, installments, card_brand, card_last4, environment, provider_charge_id, failure_reason, created_at, orders(id, number)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  if (sp.status && sp.status in PAYMENT_STATUS_LABEL) q = q.eq("status", sp.status);
  const { data, count } = await q;
  const { data: hooks } = canRole(role, "manager")
    ? await supabase.from("webhook_events").select("id, event_type, auth_valid, processed_at, error, received_at").order("received_at", { ascending: false }).limit(15)
    : { data: null };
  const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

  return (
    <>
      <PageHeader title="Pagamentos" description="Transações enviadas à Stone. Recusas, estornos e pendências ficam registradas aqui." />
      <form className="mb-4 flex gap-2">
        <select name="status" defaultValue={sp.status ?? ""} className="field max-w-[240px]"><option value="">Todos</option>{Object.entries(PAYMENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-linha px-5">Filtrar</button>
      </form>
      <Table head={["Data", "Pedido", "Forma", "Valor", "Status", "Cobrança Stone", "Motivo"]} empty={!data?.length}>
        {(data ?? []).map((p) => {
          const o = p.orders as unknown as { id: string; number: number } | null;
          return (
            <tr key={p.id}>
              <Td className="preco whitespace-nowrap">{dt(p.created_at)}</Td>
              <Td>{o && <Link className="link" href={`/admin/pedidos/${o.id}`}>{o.number}</Link>}</Td>
              <Td>{p.method === "pix" ? "Pix" : `Cartão ${p.installments}x ${p.card_brand ?? ""} ${p.card_last4 ? `•${p.card_last4}` : ""}`}{p.environment === "sandbox" && <span className="ml-1 text-xs text-ouro-escuro">teste</span>}</Td>
              <Td className="preco">{formatBRL(p.amount_cents)}{p.refunded_cents > 0 && <span className="block text-xs">− {formatBRL(p.refunded_cents)}</span>}</Td>
              <Td><Badge tone={statusTone(p.status)}>{PAYMENT_STATUS_LABEL[p.status]}</Badge></Td>
              <Td className="text-xs">{p.provider_charge_id ?? "—"}</Td>
              <Td className="max-w-[260px] text-xs text-pedra">{p.failure_reason}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PER)} href={(n) => `/admin/pagamentos?p=${n}${sp.status ? `&status=${sp.status}` : ""}`} />
      {hooks && (
        <Card title="Webhooks recebidos" className="mt-8">
          <Table head={["Recebido", "Evento", "Autenticado", "Processado", "Erro"]} empty={!hooks.length}>
            {hooks.map((h) => <tr key={h.id}><Td className="preco">{dt(h.received_at)}</Td><Td>{h.event_type}</Td><Td><Badge tone={h.auth_valid ? "good" : "bad"}>{h.auth_valid ? "sim" : "não"}</Badge></Td><Td>{h.processed_at ? dt(h.processed_at) : "—"}</Td><Td className="text-xs text-pedra">{h.error}</Td></tr>)}
          </Table>
        </Card>
      )}
    </>
  );
}
