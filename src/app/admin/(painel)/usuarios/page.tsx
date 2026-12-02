import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/service";
import { PageHeader, Card, Table, Td, Badge } from "@/components/admin/ui";
import { InviteAdminForm } from "@/components/admin/invite";
import { updateAdmin } from "./actions";

export const metadata = { title: "Usuários do painel" };
const ROLES: [string, string, string][] = [
  ["owner", "Proprietário", "tudo, inclusive configurações, pagamentos e usuários"],
  ["manager", "Gerente", "catálogo, cupons, frete, estornos, relatórios e auditoria"],
  ["operator", "Operador", "produtos, estoque, banners e andamento de pedidos"],
  ["viewer", "Consulta", "somente visualização"],
];

export default async function AdminUsers() {
  const { user } = await requireAdmin("owner");
  const admin = createServiceClient();
  const { data: rows } = await admin.from("admin_users").select("*").order("created_at");
  const users = await Promise.all((rows ?? []).map(async (r) => {
    const { data } = await admin.auth.admin.getUserById(r.user_id);
    const { data: f } = await admin.auth.admin.mfa.listFactors({ userId: r.user_id });
    return { ...r, email: data?.user?.email, lastSignIn: data?.user?.last_sign_in_at, mfa: (f?.factors ?? []).some((x) => x.status === "verified") };
  }));
  return (
    <>
      <PageHeader title="Usuários do painel" description="Todo administrador precisa de senha e de código do aplicativo autenticador (MFA) para entrar." />
      <Card title="Dar acesso a uma pessoa"><InviteAdminForm roles={ROLES} /></Card>
      <div className="mt-6">
        <Table head={["E-mail", "Perfil", "MFA", "Último acesso", "Situação", ""]}>
          {users.map((u) => (
            <tr key={u.user_id}>
              <Td>{u.email}{u.user_id === user.id && <span className="ml-1 text-xs text-pedra">(você)</span>}</Td>
              <Td>
                <form action={updateAdmin} className="flex gap-1">
                  <input type="hidden" name="user_id" value={u.user_id} /><input type="hidden" name="action" value="role" />
                  <select name="role" defaultValue={u.role} className="field w-auto px-2 py-1 text-sm">{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <button className="text-sm underline">alterar</button>
                </form>
              </Td>
              <Td><Badge tone={u.mfa ? "good" : "warn"}>{u.mfa ? "ativo" : "pendente"}</Badge></Td>
              <Td className="preco">{u.lastSignIn ? new Date(u.lastSignIn).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—"}</Td>
              <Td><Badge tone={u.active ? "good" : "neutral"}>{u.active ? "ativo" : "bloqueado"}</Badge></Td>
              <Td>
                {u.user_id !== user.id && (
                  <div className="flex gap-3 text-sm">
                    <form action={updateAdmin}><input type="hidden" name="user_id" value={u.user_id} /><input type="hidden" name="action" value="toggle" /><button className="underline">{u.active ? "Bloquear" : "Reativar"}</button></form>
                    {u.mfa && <form action={updateAdmin}><input type="hidden" name="user_id" value={u.user_id} /><input type="hidden" name="action" value="reset_mfa" /><button className="underline">Redefinir MFA</button></form>}
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      </div>
    </>
  );
}
