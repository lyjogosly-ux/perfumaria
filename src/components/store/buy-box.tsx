"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./cart-context";
import { Price } from "./price";
import { formatBRL, installmentOptions } from "@/lib/money";
import { formatCEP } from "@/lib/br";
import { toggleFavorite } from "@/app/(store)/favoritos/actions";
import type { PaymentSettings } from "@/lib/settings";

type Variant = { id: string; label: string; colorHex: string | null; sku: string; priceCents: number; listCents: number; stock: number };

export function BuyBox({ productId, productName, variants, initialFavorite, loggedIn, payments }: {
  productId: string; productName: string; variants: Variant[]; initialFavorite: boolean; loggedIn: boolean; payments: PaymentSettings;
}) {
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0];
  const [selected, setSelected] = useState(firstAvailable?.id);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [fav, setFav] = useState(initialFavorite);
  const { add } = useCart();
  const router = useRouter();
  const v = variants.find((x) => x.id === selected);

  if (!v) return <p className="mt-8 text-pedra">Indisponível no momento.</p>;
  const inst = installmentOptions(v.priceCents, payments.max_installments, payments.min_installment_cents).at(-1);
  const pixPrice = payments.pix_discount_percent > 0 ? Math.floor(v.priceCents * (1 - payments.pix_discount_percent / 100)) : null;

  return (
    <div className="mt-8 space-y-7">
      <div>
        <Price cents={v.priceCents} listCents={v.listCents} size="lg" />
        <div className="mt-1 space-y-0.5 text-sm text-pedra">
          {payments.card_enabled && inst && inst.n > 1 && <p>ou {inst.n}x de {formatBRL(inst.valueCents)} sem juros no cartão</p>}
          {payments.pix_enabled && pixPrice && <p>{formatBRL(pixPrice)} no Pix ({payments.pix_discount_percent}% de desconto)</p>}
        </div>
      </div>

      {variants.length > 1 && (
        <fieldset>
          <legend className="mb-3 text-sm text-pedra">Opções</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((x) => (
              <button key={x.id} onClick={() => { setSelected(x.id); setQty(1); setAdded(false); }} aria-pressed={x.id === selected} disabled={x.stock <= 0}
                className={`min-w-[88px] border px-4 py-2.5 text-left transition-colors ${x.id === selected ? "border-noir bg-noir text-white" : "border-noir/25 hover:border-noir"} disabled:border-noir/10 disabled:text-pedra/50 disabled:line-through`}>
                <span className="flex items-center gap-2">{x.colorHex && <span className="h-3.5 w-3.5 rounded-full border border-noir/20" style={{ background: x.colorHex }} />}{x.label}</span>
                <span className={`block text-xs ${x.id === selected ? "text-areia" : "text-pedra"}`}>{x.stock > 0 ? formatBRL(x.priceCents) : "esgotado"}</span>
              </button>
            ))}
          </div>
          {v.stock > 0 && v.stock <= 3 && <p className="mt-3 text-sm text-ouro-escuro">Restam {v.stock} unidades</p>}
        </fieldset>
      )}

      {v.stock > 0 ? (
        <div className="flex gap-3">
          <div className="flex items-center border border-noir/25">
            <button className="h-full px-4" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Diminuir quantidade">−</button>
            <span className="preco w-8 text-center" aria-live="polite">{qty}</span>
            <button className="h-full px-4" onClick={() => setQty(Math.min(v.stock, 10, qty + 1))} aria-label="Aumentar quantidade">+</button>
          </div>
          <button className="btn-noir flex-1" onClick={() => { add(v.id, qty); setAdded(true); }}>
            {added ? "Adicionado à sacola" : "Adicionar à sacola"}
          </button>
          <button
            aria-label={fav ? "Remover dos favoritos" : "Salvar nos favoritos"} aria-pressed={fav}
            className="border border-noir/25 px-4 hover:border-noir"
            onClick={async () => {
              if (!loggedIn) return router.push(`/entrar?next=${encodeURIComponent(location.pathname)}`);
              setFav(!fav);
              const r = await toggleFavorite(productId);
              setFav(r.favorite);
            }}>
            <svg width="20" height="20" viewBox="0 0 22 22" fill={fav ? "#A8834A" : "none"} stroke={fav ? "#A8834A" : "currentColor"} strokeWidth="1.3"><path d="M11 19s-7-4.4-7-9.5A3.9 3.9 0 0 1 11 7a3.9 3.9 0 0 1 7 2.5C18 14.6 11 19 11 19z" /></svg>
          </button>
        </div>
      ) : (
        <p className="border border-noir/15 bg-linho px-4 py-3 text-pedra">Este volume está esgotado. Fale conosco pelo WhatsApp para saber da reposição.</p>
      )}
      {added && <button onClick={() => router.push("/carrinho")} className="link text-sm">Ir para a sacola e finalizar</button>}

      <ShippingSimulator subtotalCents={v.priceCents * qty} />
      <p className="text-xs text-pedra">SKU {v.sku} — {productName}{variants.length === 1 && v.label !== "Único" ? ` — ${v.label}` : ""}</p>
    </div>
  );
}

function ShippingSimulator({ subtotalCents }: { subtotalCents: number }) {
  const [cep, setCep] = useState("");
  const [result, setResult] = useState<{ options: { name: string; priceCents: number; daysMin: number; daysMax: number }[]; message?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <form className="border-t border-noir/15 pt-6" onSubmit={async (e) => {
      e.preventDefault(); setLoading(true);
      const res = await fetch(`/api/shipping?cep=${cep.replace(/\D/g, "")}&subtotal=${subtotalCents}`);
      setResult(res.ok ? await res.json() : { options: [], message: "CEP inválido." });
      setLoading(false);
    }}>
      <label htmlFor="cep-sim" className="text-sm text-pedra">Calcular frete e prazo</label>
      <div className="mt-2 flex gap-2">
        <input id="cep-sim" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" value={cep} onChange={(e) => setCep(formatCEP(e.target.value))} className="field max-w-[160px]" maxLength={9} />
        <button className="btn-linha px-5" disabled={loading || cep.replace(/\D/g, "").length !== 8}>{loading ? "Calculando…" : "Calcular"}</button>
      </div>
      {result && (
        <ul className="mt-4 space-y-1.5 text-sm" aria-live="polite">
          {result.options.map((o) => (
            <li key={o.name} className="flex justify-between gap-4"><span>{o.name} — {o.daysMin === o.daysMax ? `${o.daysMax}` : `${o.daysMin} a ${o.daysMax}`} dias úteis</span><span className="preco">{o.priceCents === 0 ? "Grátis" : formatBRL(o.priceCents)}</span></li>
          ))}
          {result.message && <li className="text-pedra">{result.message}</li>}
        </ul>
      )}
    </form>
  );
}
