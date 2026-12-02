"use client";
import { useActionState, useState } from "react";
import { saveSettings, savePage } from "@/app/admin/(painel)/configuracoes/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";

type Field = [name: string, label: string, kind?: "wide" | "check"];

export function SettingsForm({ k, values, fields }: { k: string; values?: Record<string, unknown>; fields: Field[] }) {
  const [state, action] = useActionState(saveSettings, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" id={`form-${k}`}>
      <input type="hidden" name="_key" value={k} />
      {fields.map(([name, label, kind]) => kind === "check"
        ? <label key={name} className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={!!values?.[name]} className="accent-[#A8834A]" />{label}</label>
        : <label key={name} className={kind === "wide" ? "sm:col-span-2" : ""}><span className="label">{label}</span><input name={name} id={`${k}-${name}`} defaultValue={String(values?.[name] ?? "")} className="field" /></label>)}
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
      <div><Submit pending="Salvando…" className="btn-noir">Salvar</Submit></div>
    </form>
  );
}

/** Busca dados públicos do CNPJ e preenche o formulário para revisão (não salva sozinho). */
export function CnpjLookup({ cnpj }: { cnpj: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <button type="button" className="btn-linha px-4 py-2 text-sm" disabled={busy} onClick={async () => {
        setBusy(true); setMsg(null);
        const current = (document.getElementById("company-cnpj") as HTMLInputElement | null)?.value || cnpj;
        const r = await fetch(`/api/admin/cnpj?cnpj=${encodeURIComponent(current)}`);
        const d = await r.json().catch(() => ({}));
        setBusy(false);
        if (!r.ok) return setMsg(d.error ?? "Consulta indisponível.");
        for (const f of ["legal_name", "trade_name", "address"]) {
          const el = document.getElementById(`company-${f}`) as HTMLInputElement | null;
          if (el && d[f]) el.value = d[f];
        }
        setMsg(`Receita Federal: ${d.legal_name ?? "?"} — situação ${d.situacao ?? "?"}${d.cnae ? ` — ${d.cnae}` : ""}. Revise e clique em Salvar.`);
      }}>{busy ? "Consultando…" : "Consultar CNPJ"}</button>
      {msg && <p className="text-sm text-pedra">{msg}</p>}
    </div>
  );
}

export function PageEditor({ slug, title, body, customized }: { slug: string; title: string; body: string; customized: boolean }) {
  const [state, action] = useActionState(savePage, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slug" value={slug} />
      <label className="block"><span className="label">Título</span><input name="title" defaultValue={title} className="field" /></label>
      <label className="block"><span className="label">Texto (linha em branco separa parágrafos; “## ” no início cria um subtítulo)</span><textarea name="body" defaultValue={body} rows={14} className="field font-mono text-sm" /></label>
      <p className="text-xs text-pedra">Marcadores substituídos automaticamente: {"{{loja}} {{razao_social}} {{razao_social_ou_loja}} {{cnpj}} {{endereco}} {{email}}"}</p>
      <FormMessage state={state} />
      <div className="flex gap-3">
        <Submit pending="Salvando…" className="btn-noir">Salvar página</Submit>
        {customized && <button name="_reset" value="1" className="btn-linha">Restaurar texto padrão</button>}
      </div>
    </form>
  );
}
