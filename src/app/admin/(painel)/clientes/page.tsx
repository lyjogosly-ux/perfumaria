import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/service";
import { formatBRL } from "@/lib/money";
import { formatPhone } from "@/lib/br";
import { PageHeader, Table, Td, Pager } from "@/components/admin/ui";

export const metadata = { title: "Clientes" };
const PER = 50;

export default async function CustomersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const { supabase } = await requireAdmin("viewer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  let q = supabase.from("profiles").select("id, full_name, phone, marketing_consent, created_at", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  if (sp.q) q = q.ilike("full_name", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data, count } = await q;
  const ids = (data ?? []).map((c) => c.id);
  const { data: orders } = ids.length ? await supabase.from("orders").select("user_id, total_cents, status").in("user_id", ids) : { data: [] };
  // e-mails vêm do Auth (somente servidor)
  const emails = new Map<string, string>();
  if (ids.length) {
    const admin = createServiceClient();
    await Promise.all(ids.map(async (id) => { const { data: u } = await admin.auth.admin.getUserById(id); if (u?.user?.email) emails.set(id, u.user.email); }));
  }
  return (
    <>
      <PageHeader title="Clientes" description={`${count ?? 0} cadastros`} />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={sp.q} placeholder="Buscar pelo nome" className="field max-w-xs" /><button className="btn-linha px-5">Buscar</button></form>
      <Table head={["Nome", "E-mail", "Telefone", "Cadastro", "Pedidos pagos", "Total comprado", "Marketing"]} empty={!data?.length}>
        {(data ?? []).map((c) => {
          const mine = (orders ?? []).filter((o) => o.user_id === c.id && ["paid", "processing", "shipped", "delivered"].includes(o.status));
          return (
            <tr key={c.id}>
              <Td>{c.full_name ?? "—"}</Td><Td>{emails.get(c.id) ?? "—"}</Td><Td>{c.phone ? formatPhone(c.phone) : "—"}</Td>
              <Td className="preco">{new Date(c.created_at).toLocaleDateString("pt-BR")}</Td><Td>{mine.length}</Td>
              <Td className="preco">{formatBRL(mine.reduce((a, o) => a + o.total_cents, 0))}</Td><Td>{c.marketing_consent ? "aceita" : "não"}</Td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PER)} href={(n) => `/admin/clientes?p=${n}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`} />
    </>
  );
}
