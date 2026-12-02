"use client";
import { useActionState } from "react";
import { inviteAdmin } from "@/app/admin/(painel)/usuarios/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export function InviteAdminForm({ roles }: { roles: [string, string, string][] }) {
  const [state, action] = useActionState(inviteAdmin, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
      <label><span className="label">E-mail</span><input name="email" type="email" required className="field" /></label>
      <label><span className="label">Perfil</span><select name="role" defaultValue="operator" className="field">{roles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <Submit pending="Enviando…" className="btn-noir">Conceder acesso</Submit>
      <ul className="text-xs text-pedra sm:col-span-3">{roles.map(([k, l, d]) => <li key={k}><b className="font-normal text-noir">{l}:</b> {d}</li>)}</ul>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}
