import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/status";

export const metadata = { title: "Meus pedidos" };

export default async function OrdersPage() {
  const { supabase } = await requireUser("/conta/pedidos");
  const { data: orders } = await supabase.from("orders").select("id, number, status, total_cents, created_at, tracking_code, order_items(quantity)").order("created_at", { ascending: false });
  return (
    <div>
      <h1 className="text-d-3">Pedidos</h1>
      {!orders?.length ? (
        <p className="mt-6 text-pedra">Você ainda não fez nenhum pedido. <Link href="/produtos" className="link">Ver perfumes</Link></p>
      ) : (
        <ul className="mt-8 divide-y divide-noir/10 border-y border-noir/10">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/pedido/${o.id}`} className="grid grid-cols-2 gap-2 py-5 hover:bg-linho sm:grid-cols-[120px_1fr_1fr_auto] sm:items-center sm:px-3">
                <span className="font-display text-xl">nº {o.number}</span>
                <span className="text-sm text-pedra">{new Date(o.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} — {o.order_items.reduce((a: number, i: { quantity: number }) => a + i.quantity, 0)} itens</span>
                <span>{ORDER_STATUS_LABEL[o.status]}{o.tracking_code ? ` — rastreio ${o.tracking_code}` : ""}</span>
                <span className="preco text-right">{formatBRL(o.total_cents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
