"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "@/app/(store)/entrar/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export function SignInForm({ next, linkError }: { next: string; linkError: boolean }) {
  const [state, action] = useActionState(signIn, linkError ? { error: "O link expirou ou é inválido. Tente novamente." } : null);
  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="block"><span className="label">E-mail</span><input name="email" type="email" autoComplete="email" required className="field" /></label>
        <label className="block"><span className="label">Senha</span><input name="password" type="password" autoComplete="current-password" required className="field" /></label>
        <FormMessage state={state} />
        <Submit pending="Entrando…">Entrar</Submit>
      </form>
      <div className="mt-6 flex justify-between text-sm">
        <Link href="/recuperar-senha" className="link">Esqueci minha senha</Link>
        <Link href={`/cadastro?next=${encodeURIComponent(next)}`} className="link">Criar conta</Link>
      </div>
    </>
  );
}
