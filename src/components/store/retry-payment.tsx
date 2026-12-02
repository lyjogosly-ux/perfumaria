"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { tokenizeCard, luhn, formatCardNumber } from "./card-tokenizer";

export function RetryPayment({ orderId, method, message, publicKey, tokenizeUrl, showForm = true }: {
  orderId: string; method: "pix" | "credit_card"; message: string; publicKey?: string; tokenizeUrl?: string; showForm?: boolean;
}) {
  const router = useRouter();
  const [card, setCard] = useState({ number: "", holderName: "", exp: "", cvv: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null); setBusy(true);
    try {
      let cardToken: string | undefined;
      if (method === "credit_card") {
        const [mm, yy] = card.exp.split("/").map(Number);
        if (!luhn(card.number) || !mm || !yy || !/^\d{3,4}$/.test(card.cvv)) throw new Error("Confira os dados do cartão.");
        cardToken = await tokenizeCard(tokenizeUrl!, publicKey!, { number: card.number, holderName: card.holderName, expMonth: mm, expYear: 2000 + yy, cvv: card.cvv });
      }
      const r = await fetch(`/api/orders/${orderId}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardToken }) });
      const body = await r.json().catch(() => ({}));
      if (!body.payment?.ok) throw new Error(body.payment?.message ?? body.error ?? "Pagamento não concluído.");
      router.replace(`/pedido/${orderId}`); router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false); setCard((c) => ({ ...c, cvv: "" }));
    }
  }

  return (
    <section className="border border-noir/15 p-6 sm:p-8">
      <p>{message}</p>
      {showForm && (
        <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-4">
          {method === "credit_card" && (
            <>
              <input className="field sm:col-span-4" placeholder="Número do cartão" inputMode="numeric" autoComplete="cc-number" value={card.number} onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })} aria-label="Número do cartão" />
              <input className="field uppercase sm:col-span-2" placeholder="Nome impresso" autoComplete="cc-name" value={card.holderName} onChange={(e) => setCard({ ...card, holderName: e.target.value })} aria-label="Nome impresso no cartão" />
              <input className="field" placeholder="MM/AA" inputMode="numeric" autoComplete="cc-exp" maxLength={5} value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value.replace(/\D/g, "").slice(0, 4).replace(/(\d{2})(\d)/, "$1/$2") })} aria-label="Validade" />
              <input className="field" placeholder="CVV" inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "") })} aria-label="Código de segurança" />
            </>
          )}
          <button className="btn-noir sm:col-span-4" disabled={busy}>{busy ? "Processando…" : method === "pix" ? "Gerar novo Pix" : "Tentar pagar novamente"}</button>
          {error && <p role="alert" className="text-sm text-ouro-escuro sm:col-span-4">{error}</p>}
        </form>
      )}
    </section>
  );
}
