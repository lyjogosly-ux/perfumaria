"use client";
import { useActionState } from "react";
import { adjustStock } from "@/app/admin/(painel)/estoque/actions";

export function StockAdjust({ variantId, current }: { variantId: string; current: number }) {
  const [state, action, pending] = useActionState(adjustStock, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-1">
      <input type="hidden" name="variant_id" value={variantId} /><input type="hidden" name="current" value={current} />
      <select name="mode" className="field w-auto px-2 py-1.5 text-sm"><option value="add">Entrada +</option><option value="remove">Saída −</option><option value="set">Definir =</option></select>
      <input name="qty" inputMode="numeric" className="field w-20 px-2 py-1.5 text-sm" placeholder="qtd" required />
      <input name="note" className="field w-44 px-2 py-1.5 text-sm" placeholder="motivo" required />
      <button className="btn-noir px-3 py-1.5 text-sm" disabled={pending}>{pending ? "…" : "Salvar"}</button>
      {state && <span className={`text-xs ${state.error ? "text-[#8A2416]" : "text-pedra"}`}>{state.error ?? state.ok}</span>}
    </form>
  );
}
