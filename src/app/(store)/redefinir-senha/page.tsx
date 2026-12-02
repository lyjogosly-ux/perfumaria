"use client";
import { useActionState } from "react";
import { updatePassword } from "../entrar/actions";
import { AuthShell } from "@/components/ui/auth-shell";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export default function NewPasswordPage() {
  const [state, action] = useActionState(updatePassword, null);
  return (
    <AuthShell title="Nova senha">
      <form action={action} className="space-y-4">
        <label className="block"><span className="label">Nova senha</span><input name="password" type="password" autoComplete="new-password" minLength={10} required className="field" /></label>
        <label className="block"><span className="label">Repita a nova senha</span><input name="confirm" type="password" autoComplete="new-password" required className="field" /></label>
        <FormMessage state={state} />
        <Submit pending="Salvando…">Salvar nova senha</Submit>
      </form>
    </AuthShell>
  );
}
