import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type AdminRole = "owner" | "manager" | "operator" | "viewer";
const RANK: Record<AdminRole, number> = { owner: 4, manager: 3, operator: 2, viewer: 1 };

export async function getUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function requireUser(next = "/conta") {
  const { supabase, user } = await getUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}

/**
 * Garante administrador ativo, com papel mínimo e sessão MFA (aal2).
 * Use no início de TODA página, server action e rota do /admin.
 */
export async function requireAdmin(minRole: AdminRole = "viewer", opts: { api?: boolean } = {}) {
  const { supabase, user } = await getUser();
  const deny = (to: string): never => {
    if (opts.api) throw new AdminAuthError(to === "/admin/entrar" ? 401 : 403);
    redirect(to);
  };
  if (!user) return deny("/admin/entrar");

  const { data: admin } = await supabase.from("admin_users").select("role, active").eq("user_id", user!.id).maybeSingle();
  if (!admin?.active) return deny("/admin/entrar?erro=sem-acesso");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return deny("/admin/mfa");

  if (RANK[admin.role as AdminRole] < RANK[minRole]) return deny("/admin?erro=permissao");
  return { supabase, user: user!, role: admin.role as AdminRole };
}

export class AdminAuthError extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? "Não autenticado" : "Sem permissão");
  }
}

export function canRole(role: AdminRole, min: AdminRole) {
  return RANK[role] >= RANK[min];
}
