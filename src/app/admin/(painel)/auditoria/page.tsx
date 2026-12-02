import { requireAdmin } from "@/lib/auth";
import { PageHeader, Table, Td, Pager } from "@/components/admin/ui";

export const metadata = { title: "Auditoria" };
const PER = 60;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ p?: string; entidade?: string }> }) {
  const { supabase } = await requireAdmin("manager");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.p) || 1);
  let q = supabase.from("audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  if (sp.entidade) q = q.eq("entity", sp.entidade);
  const { data, count } = await q;
  const { data: admins } = await supabase.from("admin_users").select("user_id");
  return (
    <>
      <PageHeader title="Auditoria" description="Registro automático de alterações feitas no painel e de acessos administrativos." />
      <form className="mb-4 flex gap-2"><input name="entidade" defaultValue={sp.entidade} placeholder="Filtrar por tabela (ex.: products)" className="field max-w-xs" /><button className="btn-linha px-5">Filtrar</button></form>
      <Table head={["Data", "Usuário", "Ação", "Entidade", "Alterações"]} empty={!data?.length}>
        {(data ?? []).map((l) => (
          <tr key={l.id}>
            <Td className="preco whitespace-nowrap">{new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</Td>
            <Td className="text-xs">{l.actor_id ? (admins?.some((a) => a.user_id === l.actor_id) ? l.actor_id.slice(0, 8) : `${l.actor_id.slice(0, 8)} (cliente)`) : "sistema"}{l.ip ? <span className="block text-pedra">{l.ip}</span> : null}</Td>
            <Td>{l.action}</Td><Td>{l.entity} {l.entity_id ? <span className="text-xs text-pedra">{String(l.entity_id).slice(0, 12)}</span> : null}</Td>
            <Td className="max-w-[420px] text-xs text-pedra"><code className="line-clamp-3 break-all">{diff(l.old_data, l.new_data)}</code></Td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PER)} href={(n) => `/admin/auditoria?p=${n}${sp.entidade ? `&entidade=${sp.entidade}` : ""}`} />
    </>
  );
}

function diff(oldD: Record<string, unknown> | null, newD: Record<string, unknown> | null): string {
  if (!oldD) return JSON.stringify(newD ?? {});
  if (!newD) return "removido";
  return Object.keys(newD).filter((k) => !["updated_at", "search"].includes(k) && JSON.stringify(oldD[k]) !== JSON.stringify(newD[k]))
    .map((k) => `${k}: ${JSON.stringify(oldD[k])} → ${JSON.stringify(newD[k])}`).join("; ") || "sem mudanças visíveis";
}
