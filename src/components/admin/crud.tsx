"use client";
import { useActionState, useState } from "react";
import { saveEntity, deleteEntity } from "@/app/admin/(painel)/crud-actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";

export type FieldDef =
  | { name: string; label: string; type?: "text" | "number" | "datetime-local" | "money"; placeholder?: string; span?: 1 | 2 | 3; required?: boolean }
  | { name: string; label: string; type: "select"; options: [string, string][]; span?: 1 | 2 | 3 }
  | { name: string; label: string; type: "checkbox"; span?: 1 | 2 | 3 }
  | { name: string; label: string; type: "textarea"; span?: 1 | 2 | 3 }
  | { name: string; label: string; type: "file"; span?: 1 | 2 | 3; hint?: string };

/** Formulário genérico (criar/editar) para cadastros simples do painel. */
export function EntityForm({ entity, fields, values, submitLabel = "Salvar", onSaved }: {
  entity: string; fields: FieldDef[]; values?: Record<string, unknown> & { id?: string }; submitLabel?: string; onSaved?: () => void;
}) {
  const [state, action] = useActionState(async (s: Parameters<typeof saveEntity>[0], fd: FormData) => {
    const r = await saveEntity(s, fd);
    if (r?.ok) onSaved?.();
    return r;
  }, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3" encType="multipart/form-data">
      <input type="hidden" name="_entity" value={entity} />
      {values?.id && <input type="hidden" name="id" value={values.id} />}
      {fields.map((f) => {
        const v = values?.[f.name];
        const span = f.span === 3 ? "sm:col-span-3" : f.span === 2 ? "sm:col-span-2" : "";
        if (f.type === "checkbox") return <label key={f.name} className={`flex items-center gap-2 text-sm ${span}`}><input type="checkbox" name={f.name} defaultChecked={v === undefined ? true : !!v} className="accent-[#A8834A]" />{f.label}</label>;
        return (
          <label key={f.name} className={`block ${span}`}>
            <span className="label">{f.label}</span>
            {f.type === "select" ? <select name={f.name} defaultValue={String(v ?? f.options[0]?.[0] ?? "")} className="field">{f.options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              : f.type === "textarea" ? <textarea name={f.name} defaultValue={String(v ?? "")} rows={3} className="field" />
              : f.type === "file" ? <><input type="file" name={f.name} accept="image/jpeg,image/png,image/webp,image/avif" className="block w-full text-sm" />{f.hint && <span className="text-xs text-pedra">{f.hint}</span>}</>
              : <input name={f.name} type={f.type === "money" ? "text" : f.type ?? "text"} inputMode={f.type === "money" || f.type === "number" ? "decimal" : undefined}
                  defaultValue={f.type === "datetime-local" && typeof v === "string" ? v.slice(0, 16) : f.type === "money" && typeof v === "number" ? (v / 100).toFixed(2).replace(".", ",") : String(v ?? "")}
                  placeholder={"placeholder" in f ? f.placeholder : undefined} required={"required" in f ? f.required : undefined} className="field" />}
          </label>
        );
      })}
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
      <div className="sm:col-span-3"><Submit pending="Salvando…" className="btn-noir">{submitLabel}</Submit></div>
    </form>
  );
}

export function EditRow({ entity, fields, values, summary }: { entity: string; fields: FieldDef[]; values: Record<string, unknown> & { id: string }; summary: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">{summary}</div>
        <div className="flex gap-4 text-sm">
          <button className="underline" onClick={() => setOpen(!open)}>{open ? "Fechar" : "Editar"}</button>
          <form action={deleteEntity} onSubmit={(e) => { if (!confirm("Excluir este registro? Se ele já foi usado em vendas, será apenas desativado.")) e.preventDefault(); }}>
            <input type="hidden" name="_entity" value={entity} /><input type="hidden" name="id" value={values.id} />
            <button className="text-[#8A2416] underline">Excluir</button>
          </form>
        </div>
      </div>
      {open && <div className="border-t border-noir/10 p-4"><EntityForm entity={entity} fields={fields} values={values} onSaved={() => setOpen(false)} /></div>}
    </li>
  );
}
