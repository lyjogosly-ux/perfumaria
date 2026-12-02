"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "../entrar/actions";
import { AuthShell } from "@/components/ui/auth-shell";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export default function SignUpPage() {
  const [state, action] = useActionState(signUp, null);
  if (state?.ok) return <AuthShell title="Confirme seu e-mail"><FormMessage state={state} /></AuthShell>;
  return (
    <AuthShell title="Criar conta">
      <form action={action} className="space-y-4">
        <label className="block"><span className="label">Nome completo</span><input name="name" autoComplete="name" required className="field" /></label>
        <label className="block"><span className="label">E-mail</span><input name="email" type="email" autoComplete="email" required className="field" /></label>
        <label className="block"><span className="label">Celular</span><input name="phone" type="tel" autoComplete="tel" required className="field" /></label>
        <label className="block"><span className="label">Senha (mínimo 10 caracteres, com letras e números)</span><input name="password" type="password" autoComplete="new-password" minLength={10} required className="field" /></label>
        <label className="flex gap-3 text-sm"><input type="checkbox" name="terms" required className="mt-1 accent-[#A8834A]" /><span>Li e aceito os <Link href="/termos-de-uso" className="link" target="_blank">termos de uso</Link> e a <Link href="/politica-de-privacidade" className="link" target="_blank">política de privacidade</Link>.</span></label>
        <label className="flex gap-3 text-sm"><input type="checkbox" name="marketing" className="mt-1 accent-[#A8834A]" /><span>Quero receber novidades e ofertas por e-mail e WhatsApp (opcional, cancele quando quiser).</span></label>
        <FormMessage state={state} />
        <Submit pending="Criando…">Criar conta</Submit>
      </form>
      <p className="mt-6 text-sm">Já tem conta? <Link href="/entrar" className="link">Entrar</Link></p>
    </AuthShell>
  );
}
