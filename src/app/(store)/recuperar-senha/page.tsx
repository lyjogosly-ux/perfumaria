"use client";
import { useActionState } from "react";
import { requestReset } from "../entrar/actions";
import { AuthShell } from "@/components/ui/auth-shell";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export default function ResetPage() {
  const [state, action] = useActionState(requestReset, null);
  return (
    <AuthShell title="Recuperar senha">
      <p className="mb-6 text-pedra">Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.</p>
      <form action={action} className="space-y-4">
        <label className="block"><span className="label">E-mail</span><input name="email" type="email" autoComplete="email" required className="field" /></label>
        <FormMessage state={state} />
        <Submit pending="Enviando…">Enviar link</Submit>
      </form>
    </AuthShell>
  );
}
