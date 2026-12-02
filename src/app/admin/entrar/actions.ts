"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { audit } from "@/lib/audit";

export async function adminSignIn(_: { error?: string } | null, fd: FormData) {
  const ip = await clientIp();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!(await rateLimit(`admin-login:${ip}`, 8, 900)) || !(await rateLimit(`admin-login:${email}`, 5, 900))) {
    return { error: "Muitas tentativas. Aguarde 15 minutos." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: String(fd.get("password") ?? "") });
  if (error || !data.user) {
    await audit(null, "admin_login_failed", "auth", null, { email });
    return { error: "E-mail ou senha incorretos." };
  }
  const { data: admin } = await supabase.from("admin_users").select("active").eq("user_id", data.user.id).maybeSingle();
  if (!admin?.active) {
    await supabase.auth.signOut();
    await audit(data.user.id, "admin_login_denied", "auth", data.user.id);
    return { error: "Esta conta não tem acesso ao painel." };
  }
  await audit(data.user.id, "admin_login", "auth", data.user.id);
  redirect("/admin/mfa");
}

export async function adminSignOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/entrar");
}
