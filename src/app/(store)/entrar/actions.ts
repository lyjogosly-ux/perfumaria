"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { isValidCPF } from "@/lib/br";

export type FormState = { error?: string; ok?: string } | null;
const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/conta");
const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!(await rateLimit(`login:${ip}`, 10, 300)) || !(await rateLimit(`login:${email}`, 6, 900))) return { error: "Muitas tentativas. Aguarde alguns minutos." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: String(fd.get("password") ?? "") });
  if (error) return { error: error.message.includes("not confirmed") ? "Confirme seu e-mail pelo link que enviamos antes de entrar." : "E-mail ou senha incorretos." };
  redirect(safeNext(fd.get("next")));
}

const signUpSchema = z.object({
  name: z.string().trim().min(5, "Informe nome e sobrenome").max(80),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  phone: z.string().trim().min(10, "Telefone inválido").max(20),
  password: z.string().min(10, "A senha precisa ter pelo menos 10 caracteres").max(72)
    .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letras e números na senha"),
  terms: z.literal("on", { errorMap: () => ({ message: "É preciso aceitar os termos e a política de privacidade" }) }),
  marketing: z.string().optional(),
  cpf: z.string().optional().refine((v) => !v || isValidCPF(v), "CPF inválido"),
});

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await rateLimit(`signup:${await clientIp()}`, 5, 3600))) return { error: "Muitos cadastros a partir desta rede. Tente mais tarde." };
  const parsed = signUpSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: d.email, password: d.password,
    options: {
      emailRedirectTo: `${site()}/auth/callback?next=/conta`,
      data: { full_name: d.name, phone: d.phone, terms_accepted: true, marketing_consent: d.marketing === "on" },
    },
  });
  if (error) return { error: error.message.includes("registered") ? "Este e-mail já tem cadastro. Entre ou recupere a senha." : "Não foi possível criar a conta agora." };
  return { ok: `Enviamos um link de confirmação para ${d.email}. Abra o e-mail para ativar sua conta.` };
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 3600))) return { error: "Muitas solicitações. Tente mais tarde." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "E-mail inválido" };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${site()}/auth/callback?next=/redefinir-senha` });
  // Mesma resposta exista ou não a conta (evita descobrir e-mails cadastrados)
  return { ok: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return { error: "Use pelo menos 10 caracteres, com letras e números." };
  if (password !== fd.get("confirm")) return { error: "As senhas não conferem." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "O link expirou. Solicite a recuperação novamente." };
  redirect("/conta?senha=atualizada");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
