"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/service";
import { audit } from "@/lib/audit";

const role = z.enum(["owner", "manager", "operator", "viewer"]);
export type UState = { error?: string; ok?: string } | null;

export async function inviteAdmin(_: UState, fd: FormData): Promise<UState> {
  const { user } = await requireAdmin("owner");
  const parsed = z.object({ email: z.string().trim().toLowerCase().email("E-mail inválido"), role }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const admin = createServiceClient();
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");

  // Usa a conta existente, se houver; senão envia convite por e-mail
  let userId: string | null = null;
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  userId = list?.users.find((u) => u.email?.toLowerCase() === parsed.data.email)?.id ?? null;
  if (!userId) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, { redirectTo: `${site}/auth/callback?next=/redefinir-senha` });
    if (error || !data.user) return { error: `Não foi possível convidar: ${error?.message}` };
    userId = data.user.id;
  }
  const { error } = await admin.from("admin_users").upsert({ user_id: userId, role: parsed.data.role, active: true, created_by: user.id });
  if (error) return { error: error.message };
  await audit(user.id, "admin_invite", "admin_users", userId, parsed.data);
  revalidatePath("/admin/usuarios");
  return { ok: "Acesso concedido. A pessoa define a senha pelo e-mail e cadastra o autenticador no primeiro acesso." };
}

export async function updateAdmin(fd: FormData) {
  const { user } = await requireAdmin("owner");
  const userId = z.string().uuid().parse(fd.get("user_id"));
  const admin = createServiceClient();
  const action = fd.get("action");
  const { data: owners } = await admin.from("admin_users").select("user_id").eq("role", "owner").eq("active", true);
  const isLastOwner = (owners ?? []).length === 1 && owners![0].user_id === userId;

  if (action === "role") {
    const r = role.parse(fd.get("role"));
    if (isLastOwner && r !== "owner") return;
    await admin.from("admin_users").update({ role: r }).eq("user_id", userId);
  } else if (action === "toggle") {
    if (userId === user.id || isLastOwner) return;
    const { data } = await admin.from("admin_users").select("active").eq("user_id", userId).single();
    await admin.from("admin_users").update({ active: !data?.active }).eq("user_id", userId);
  } else if (action === "reset_mfa") {
    if (userId === user.id) return;
    // Remove os autenticadores: a pessoa cadastra um novo no próximo acesso
    const { data } = await admin.auth.admin.mfa.listFactors({ userId });
    for (const f of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId });
  }
  await audit(user.id, `admin_${action}`, "admin_users", userId, Object.fromEntries(fd));
  revalidatePath("/admin/usuarios");
}
