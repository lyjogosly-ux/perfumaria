import { requireAdmin, canRole } from "@/lib/auth";
import { PageHeader, Table, Td, Badge, Card } from "@/components/admin/ui";
import { StockAdjust } from "@/components/admin/stock-adjust";

export const metadata = { title: "Estoque" };

export default async function StockPage({ searchParams }: { searchParams: Promise<{ q?: string; baixo?: string }> }) {
  const { supabase, role } = await requireAdmin("viewer");
  const sp = await searchParams;
  let q = supabase.from("product_variants").select("id, sku, volume_ml, color, option_label, stock, low_stock_threshold, active, products!inner(name, brands(name))").order("stock").limit(300);
  if (sp.q) q = q.or(`sku.ilike.%${sp.q.replace(/[%_,()]/g, "")}%`);
  const { data } = await q;
  const rows = (data ?? []).filter((v) => sp.baixo !== "1" || v.stock <= v.low_stock_threshold);
  const { data: moves } = await supabase.from("inventory_movements").select("id, delta, reason, note, created_at, product_variants(sku)").order("created_at", { ascending: false }).limit(20);
  const REASON: Record<string, string> = { order_reserved: "Venda (reserva)", order_released: "Pedido cancelado", order_refunded: "Estorno", order_reserved_late: "Pagamento tardio", manual_adjust: "Ajuste manual", restock: "Entrada" };

  return (
    <>
      <PageHeader title="Estoque" description="O estoque é reservado quando o pedido é criado e devolvido automaticamente se o pagamento não ocorrer." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="SKU" className="field max-w-xs" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="baixo" value="1" defaultChecked={sp.baixo === "1"} className="accent-[#A8834A]" /> Só estoque baixo</label>
        <button className="btn-linha px-5">Filtrar</button>
      </form>
      <Table head={["Produto", "SKU", "Estoque", canRole(role, "operator") ? "Ajustar" : ""]} empty={!rows.length}>
        {rows.map((v) => {
          const p = v.products as unknown as { name: string; brands: { name: string } | null };
          return (
            <tr key={v.id}>
              <Td>{p.name} {[v.volume_ml ? `${v.volume_ml} ml` : null, v.color, v.option_label].filter(Boolean).join(" · ")}<span className="block text-xs text-pedra">{p.brands?.name}{!v.active && " — volume inativo"}</span></Td>
              <Td>{v.sku}</Td>
              <Td><Badge tone={v.stock === 0 ? "bad" : v.stock <= v.low_stock_threshold ? "warn" : "neutral"}>{v.stock} un.</Badge></Td>
              <Td>{canRole(role, "operator") && <StockAdjust variantId={v.id} current={v.stock} />}</Td>
            </tr>
          );
        })}
      </Table>
      <Card title="Últimas movimentações" className="mt-8">
        <Table head={["Data", "SKU", "Quantidade", "Motivo", "Obs."]} empty={!moves?.length}>
          {(moves ?? []).map((m) => (
            <tr key={m.id}><Td className="preco">{new Date(m.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</Td><Td>{(m.product_variants as unknown as { sku: string } | null)?.sku}</Td><Td className="preco">{m.delta > 0 ? `+${m.delta}` : m.delta}</Td><Td>{REASON[m.reason] ?? m.reason}</Td><Td className="text-pedra">{m.note}</Td></tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
