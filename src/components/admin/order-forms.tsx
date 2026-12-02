"use client";
import { useActionState } from "react";
import { changeStatus, saveTracking, refund } from "@/app/admin/(painel)/pedidos/actions";
import { FormMessage, Submit } from "@/components/ui/form-bits";
import { formatBRL } from "@/lib/money";

const NEXT: Record<string, [string, string][]> = {
  pending_payment: [["canceled", "Cancelar pedido"]],
  payment_failed: [["canceled", "Cancelar pedido"]],
  paid: [["processing", "Em separação"], ["shipped", "Enviado"]],
  processing: [["shipped", "Enviado"]],
  shipped: [["delivered", "Entregue"]],
};

export function StatusForm({ id, status }: { id: string; status: string }) {
  const [state, action] = useActionState(changeStatus, null);
  const options = NEXT[status] ?? [];
  if (!options.length) return <p className="text-sm text-pedra">Nenhuma mudança disponível para este status.</p>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <select name="to" className="field">{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <input name="note" placeholder="Observação (opcional)" className="field" />
      <FormMessage state={state} />
      <Submit pending="Salvando…" className="btn-noir w-full">Atualizar status</Submit>
    </form>
  );
}

export function TrackingForm({ id, tracking, carrier, notes, canShip }: { id: string; tracking: string | null; carrier: string | null; notes: string | null; canShip: boolean }) {
  const [state, action] = useActionState(saveTracking, null);
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-noir/10 pt-4">
      <input type="hidden" name="id" value={id} />
      <input name="carrier" defaultValue={carrier ?? ""} placeholder="Transportadora (ex.: Correios)" className="field" />
      <input name="tracking_code" defaultValue={tracking ?? ""} placeholder="Código de rastreio" className="field" />
      {canShip && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mark_shipped" defaultChecked className="accent-[#A8834A]" /> Marcar como enviado</label>}
      <textarea name="notes" defaultValue={notes ?? ""} rows={2} placeholder="Observações internas" className="field" />
      <FormMessage state={state} />
      <Submit pending="Salvando…" className="btn-linha w-full">Salvar envio</Submit>
    </form>
  );
}

export function RefundForm({ paymentId, orderId, availableCents }: { paymentId: string; orderId: string; availableCents: number }) {
  const [state, action] = useActionState(refund, null);
  return (
    <details className="mt-4 border-t border-noir/10 pt-4">
      <summary className="cursor-pointer text-sm">Estornar pagamento (disponível: {formatBRL(availableCents)})</summary>
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="payment_id" value={paymentId} /><input type="hidden" name="order_id" value={orderId} />
        <label><span className="label">Valor (vazio = total)</span><input name="amount" inputMode="decimal" className="field" placeholder="0,00" /></label>
        <label><span className="label">Motivo</span><input name="reason" className="field" required /></label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="confirm" className="accent-[#A8834A]" /> Confirmo o estorno. Esta ação é enviada à Stone e não pode ser desfeita.</label>
        <div className="sm:col-span-2"><FormMessage state={state} /></div>
        <Submit pending="Enviando…" className="btn-noir">Solicitar estorno</Submit>
      </form>
    </details>
  );
}
