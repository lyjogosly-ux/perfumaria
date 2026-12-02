import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/status";
import { PageHeader, Table, Td, Badge, statusTone, Pager } from "@/components/admin/ui";

export const metadata = { title: "Pedidos" };
const PER = 40;

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; p?: string }> }) {
  const { supabase } = await requireAdmin("viewer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  let q = supabase.from("orders").select("id, number, status, total_cents, payment_method, installments, customer, created_at, shipping_address", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  if (sp.status && sp.status in ORDER_STATUS_LABEL) q = q.eq("status", sp.status);
  if (sp.q) {
    const term = sp.q.replace(/[%_,()]/g, "").trim();
    q = /^\d+$/.test(term) ? q.eq("number", Number(term)) : q.or(`customer->>name.ilike.%${term}%,customer->>email.ilike.%${term}%`);
  }
  const { data, count } = await q;
  return (
    <>
      <PageHeader title="Pedidos" description={`${count ?? 0} pedidos`} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Número, nome ou e-mail" className="field max-w-xs" />
        <select name="status" defaultValue={sp.status ?? ""} className="field max-w-[220px]"><option value="">Todos os status</option>{Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-linha px-5">Filtrar</button>
      </form>
      <Table head={["Nº", "Data", "Cliente", "Destino", "Pagamento", "Total", "Status"]} empty={!data?.length}>
        {(data ?? []).map((o) => (
          <tr key={o.id} className="hover:bg-linho">
            <Td><Link className="link" href={`/admin/pedidos/${o.id}`}>{o.number}</Link></Td>
            <Td className="preco whitespace-nowrap">{new Date(o.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</Td>
            <Td>{o.customer?.name}<br /><span className="text-xs text-pedra">{o.customer?.email}</span></Td>
            <Td>{o.shipping_address?.city}/{o.shipping_address?.state}</Td>
            <Td>{o.payment_method === "pix" ? "Pix" : `Cartão ${o.installments}x`}</Td>
            <Td className="preco">{formatBRL(o.total_cents)}</Td>
            <Td><Badge tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</Badge></Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PER)} href={(n) => `/admin/pedidos?p=${n}${sp.status ? `&status=${sp.status}` : ""}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`} />
    </>
  );
}
