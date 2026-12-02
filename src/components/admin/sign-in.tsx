"use client";
import { useActionState } from "react";
import { adminSignIn } from "@/app/admin/entrar/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export function AdminSignInForm({ initialError }: { initialError: string | null }) {
  const [state, action] = useActionState(adminSignIn, initialError ? { error: initialError } : null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block"><span className="label">E-mail</span><input name="email" type="email" autoComplete="username" required className="field" /></label>
      <label className="block"><span className="label">Senha</span><input name="password" type="password" autoComplete="current-password" required className="field" /></label>
      <FormMessage state={state} />
      <Submit pending="Entrando…">Continuar</Submit>
    </form>
  );
}
