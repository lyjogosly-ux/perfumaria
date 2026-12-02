import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/status";
import { PageHeader, Card, Table, Td, Badge, statusTone } from "@/components/admin/ui";
import { RevenueChart } from "@/components/admin/revenue-chart";

export const metadata = { title: "Visão geral" };

type Dash = {
  revenue_cents: number; orders_approved: number; avg_ticket_cents: number; orders_pending: number; orders_canceled: number;
  orders_refunded: number; items_sold: number; revenue_today_cents: number; revenue_week_cents: number; revenue_month_cents: number;
  by_day: { day: string; revenue_cents: number; orders: number }[]; by_method: Record<string, number>;
  top_products: { name: string; volume_ml: number; qty: number; revenue_cents: number }[];
  low_stock: { id: string; name: string; volume_ml: number; sku: string; stock: number }[];
};

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ dias?: string; erro?: string }> }) {
  const { supabase } = await requireAdmin("viewer");
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const from = new Date(Date.now() - (days - 1) * 864e5);
  from.setHours(0, 0, 0, 0);
  const [{ data, error }, { data: tx }] = await Promise.all([
    supabase.rpc("admin_dashboard", { p_from: from.toISOString(), p_to: new Date().toISOString() }),
    supabase.from("payments").select("id, method, status, amount_cents, created_at, card_brand, orders(id, number)").order("created_at", { ascending: false }).limit(8),
  ]);
  if (error) return <p className="bg-white p-6">Não foi possível carregar o painel: {error.message}</p>;
  const d = data as Dash;

  return (
    <>
      {sp.erro === "permissao" && <p className="mb-6 border-l-2 border-ouro bg-white p-3 text-sm">Seu perfil não tem permissão para acessar aquela área.</p>}
      <PageHeader title="Visão geral" description={`Período: últimos ${days} dias`} action={
        <nav className="flex gap-1 text-sm" aria-label="Período">
          {[7, 30, 90].map((n) => <Link key={n} href={`/admin?dias=${n}`} className={`px-3 py-1.5 ${n === days ? "bg-noir text-white" : "bg-white hover:bg-areia"}`}>{n} dias</Link>)}
        </nav>
      } />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Faturamento hoje" value={formatBRL(d.revenue_today_cents)} />
        <Stat label="Últimos 7 dias" value={formatBRL(d.revenue_week_cents)} />
        <Stat label="Mês atual" value={formatBRL(d.revenue_month_cents)} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat small label="Faturamento no período" value={formatBRL(d.revenue_cents)} />
        <Stat small label="Pedidos aprovados" value={String(d.orders_approved)} />
        <Stat small label="Ticket médio" value={formatBRL(d.avg_ticket_cents)} />
        <Stat small label="Aguardando pagamento" value={String(d.orders_pending)} />
        <Stat small label="Cancelados / estornados" value={`${d.orders_canceled} / ${d.orders_refunded}`} />
      </div>

      <Card title="Faturamento por dia" className="mt-6">
        <RevenueChart data={d.by_day} />
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Produtos mais vendidos">
          <Table head={["Produto", "Qtd.", "Receita"]} empty={!d.top_products.length}>
            {d.top_products.map((p) => <tr key={p.name + p.volume_ml}><Td>{p.name}{p.volume_ml ? ` ${p.volume_ml} ml` : ""}</Td><Td className="preco">{p.qty}</Td><Td className="preco">{formatBRL(p.revenue_cents)}</Td></tr>)}
          </Table>
          <p className="mt-3 text-sm text-pedra">{d.items_sold} itens vendidos — Pix: {d.by_method.pix ?? 0} pedidos, cartão: {d.by_method.credit_card ?? 0}</p>
        </Card>
        <Card title="Estoque baixo">
          <Table head={["Produto", "SKU", "Estoque"]} empty={!d.low_stock.length}>
            {d.low_stock.map((v) => <tr key={v.id}><Td>{v.name}{v.volume_ml ? ` ${v.volume_ml} ml` : ""}</Td><Td>{v.sku}</Td><Td><Badge tone={v.stock === 0 ? "bad" : "warn"}>{v.stock === 0 ? "esgotado" : `${v.stock} un.`}</Badge></Td></tr>)}
          </Table>
          <Link href="/admin/estoque" className="link mt-3 inline-block text-sm">Ajustar estoque</Link>
        </Card>
      </div>

      <Card title="Últimas transações" className="mt-6">
        <Table head={["Data", "Pedido", "Forma", "Valor", "Status"]} empty={!tx?.length}>
          {(tx ?? []).map((t) => {
            const o = t.orders as unknown as { id: string; number: number } | null;
            return (
              <tr key={t.id}>
                <Td className="preco">{new Date(t.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</Td>
                <Td>{o && <Link className="link" href={`/admin/pedidos/${o.id}`}>nº {o.number}</Link>}</Td>
                <Td>{t.method === "pix" ? "Pix" : `Cartão${t.card_brand ? ` ${t.card_brand}` : ""}`}</Td>
                <Td className="preco">{formatBRL(t.amount_cents)}</Td>
                <Td><Badge tone={statusTone(t.status)}>{PAYMENT_STATUS_LABEL[t.status]}</Badge></Td>
              </tr>
            );
          })}
        </Table>
        <Link href="/admin/pagamentos" className="link mt-3 inline-block text-sm">Histórico completo</Link>
      </Card>
      <p className="mt-6 text-xs text-pedra">Pedidos aprovados consideram os status: {["paid", "processing", "shipped", "delivered"].map((s) => ORDER_STATUS_LABEL[s]).join(", ")}.</p>
    </>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="bg-white p-5">
      <p className="text-sm text-pedra">{label}</p>
      <p className={`preco mt-1 font-display ${small ? "text-2xl" : "text-4xl"}`}>{value}</p>
    </div>
  );
}
