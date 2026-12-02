"use client";
import { useActionState, useState } from "react";
import { updateProfile, requestDeletion, saveAddress } from "@/app/(store)/conta/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";
import { formatCEP, formatCPF, formatPhone, UFS } from "@/lib/br";

export function ProfileForm({ profile }: { profile: { full_name: string | null; cpf: string | null; phone: string | null; marketing_consent: boolean } }) {
  const [state, action] = useActionState(updateProfile, null);
  return (
    <form action={action} className="mt-6 grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2"><span className="label">Nome completo</span><input name="full_name" defaultValue={profile.full_name ?? ""} className="field" required /></label>
      <label><span className="label">CPF</span><input name="cpf" defaultValue={formatCPF(profile.cpf ?? "")} className="field" inputMode="numeric" /></label>
      <label><span className="label">Celular</span><input name="phone" defaultValue={formatPhone(profile.phone ?? "")} className="field" inputMode="tel" /></label>
      <label className="flex gap-3 text-sm sm:col-span-2"><input type="checkbox" name="marketing_consent" defaultChecked={profile.marketing_consent} className="mt-1 accent-[#A8834A]" /> Aceito receber novidades e ofertas</label>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div><Submit pending="Salvando…" className="btn-noir">Salvar dados</Submit></div>
    </form>
  );
}

export function DeletionForm() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(requestDeletion, null);
  if (!open) return <button className="ml-3 text-sm text-pedra underline underline-offset-4" onClick={() => setOpen(true)}>Solicitar exclusão da conta</button>;
  return (
    <form action={action} className="mt-6 space-y-3 border border-noir/15 p-5">
      <p className="text-sm">A exclusão remove seu cadastro, endereços e favoritos. Para confirmar, digite EXCLUIR.</p>
      <input name="confirm" className="field" autoComplete="off" />
      <textarea name="details" className="field" rows={2} placeholder="Comentário (opcional)" />
      <FormMessage state={state} />
      <Submit pending="Enviando…" className="btn-linha">Confirmar solicitação</Submit>
    </form>
  );
}

type Address = { id?: string; label: string; recipient: string; cep: string; street: string; number: string; complement: string | null; district: string; city: string; state: string; is_default?: boolean };

export function AddressForm({ address, onDone }: { address?: Address; onDone?: () => void }) {
  const [state, action] = useActionState(saveAddress, null);
  const [cep, setCep] = useState(formatCEP(address?.cep ?? ""));
  const [a, setA] = useState({ street: address?.street ?? "", district: address?.district ?? "", city: address?.city ?? "", state: address?.state ?? "SP" });
  async function lookup(v: string) {
    const d = v.replace(/\D/g, "");
    if (d.length !== 8) return;
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json()).catch(() => null);
    if (r && !r.erro) setA({ street: r.logradouro || a.street, district: r.bairro || a.district, city: r.localidade, state: r.uf });
  }
  if (state?.ok && onDone) onDone();
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-6">
      {address?.id && <input type="hidden" name="id" value={address.id} />}
      <label className="sm:col-span-2"><span className="label">Identificação</span><input name="label" defaultValue={address?.label ?? "Casa"} className="field" required /></label>
      <label className="sm:col-span-4"><span className="label">Quem recebe</span><input name="recipient" defaultValue={address?.recipient} className="field" required /></label>
      <label className="sm:col-span-2"><span className="label">CEP</span><input name="cep" value={cep} onChange={(e) => { const v = formatCEP(e.target.value); setCep(v); lookup(v); }} className="field" inputMode="numeric" maxLength={9} required /></label>
      <label className="sm:col-span-4"><span className="label">Rua</span><input name="street" value={a.street} onChange={(e) => setA({ ...a, street: e.target.value })} className="field" required /></label>
      <label className="sm:col-span-2"><span className="label">Número</span><input name="number" defaultValue={address?.number} className="field" required /></label>
      <label className="sm:col-span-4"><span className="label">Complemento</span><input name="complement" defaultValue={address?.complement ?? ""} className="field" /></label>
      <label className="sm:col-span-2"><span className="label">Bairro</span><input name="district" value={a.district} onChange={(e) => setA({ ...a, district: e.target.value })} className="field" required /></label>
      <label className="sm:col-span-3"><span className="label">Cidade</span><input name="city" value={a.city} onChange={(e) => setA({ ...a, city: e.target.value })} className="field" required /></label>
      <label className="sm:col-span-1"><span className="label">UF</span><select name="state" value={a.state} onChange={(e) => setA({ ...a, state: e.target.value })} className="field">{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm sm:col-span-6"><input type="checkbox" name="is_default" defaultChecked={address?.is_default} className="accent-[#A8834A]" /> Usar como endereço principal</label>
      <div className="sm:col-span-6"><FormMessage state={state} /></div>
      <div className="sm:col-span-6"><Submit pending="Salvando…" className="btn-noir">Salvar endereço</Submit></div>
    </form>
  );
}
