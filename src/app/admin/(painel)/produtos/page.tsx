import Link from "next/link";
import { requireAdmin, canRole } from "@/lib/auth";
import { formatBRL } from "@/lib/money";
import { GENDER_LABEL, ORIGIN_LABEL } from "@/lib/status";
import { PageHeader, Table, Td, Badge, Pager } from "@/components/admin/ui";

export const metadata = { title: "Produtos" };
const PER = 30;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; p?: string; status?: string }> }) {
  const { supabase, role } = await requireAdmin("viewer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  let q = supabase.from("products").select("id, name, slug, active, featured, gender, origin, brands(name), product_variants(volume_ml, price_cents, promo_price_cents, stock, active)", { count: "exact" })
    .order("updated_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  if (sp.q) q = q.ilike("name", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.status === "ativos") q = q.eq("active", true);
  if (sp.status === "inativos") q = q.eq("active", false);
  const { data, count } = await q;

  return (
    <>
      <PageHeader title="Produtos" description={`${count ?? 0} produtos`} action={canRole(role, "operator") && <Link href="/admin/produtos/novo" className="btn-noir">Novo produto</Link>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Buscar pelo nome" className="field max-w-xs" />
        <select name="status" defaultValue={sp.status ?? ""} className="field max-w-[160px]"><option value="">Todos</option><option value="ativos">Publicados</option><option value="inativos">Rascunhos</option></select>
        <button className="btn-linha px-5">Filtrar</button>
      </form>
      <Table head={["Produto", "Marca", "Tipo", "Volumes e preços", "Estoque", "Situação"]} empty={!data?.length}>
        {(data ?? []).map((p) => {
          const vs = (p.product_variants ?? []).filter((v) => v.active).sort((a, b) => a.volume_ml - b.volume_ml);
          const stock = vs.reduce((a, v) => a + v.stock, 0);
          return (
            <tr key={p.id} className="hover:bg-linho">
              <Td><Link href={`/admin/produtos/${p.id}`} className="link">{p.name}</Link>{p.featured && <span className="ml-2 text-xs text-ouro-escuro">destaque</span>}</Td>
              <Td>{(p.brands as unknown as { name: string } | null)?.name ?? "—"}</Td>
              <Td>{GENDER_LABEL[p.gender]}, {ORIGIN_LABEL[p.origin].toLowerCase()}</Td>
              <Td className="preco">{vs.map((v) => `${v.volume_ml} ml ${formatBRL(v.promo_price_cents ?? v.price_cents)}`).join(" — ") || "sem volumes"}</Td>
              <Td><Badge tone={stock === 0 ? "bad" : stock < 5 ? "warn" : "neutral"}>{stock} un.</Badge></Td>
              <Td><Badge tone={p.active ? "good" : "neutral"}>{p.active ? "Publicado" : "Rascunho"}</Badge></Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PER)} href={(n) => `/admin/produtos?p=${n}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}${sp.status ? `&status=${sp.status}` : ""}`} />
    </>
  );
}
