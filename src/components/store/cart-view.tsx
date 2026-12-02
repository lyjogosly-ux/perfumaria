"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "./cart-context";
import { useQuote } from "./use-quote";
import { ProductImage } from "./bottle";
import { formatBRL } from "@/lib/money";
import { formatCEP } from "@/lib/br";

export function CartView() {
  const { items, ready, setQuantity, remove, coupon, setCoupon } = useCart();
  const [cep, setCep] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const validCep = cep.replace(/\D/g, "").length === 8 ? cep : null;
  const { quote, loading } = useQuote(items, ready, validCep, coupon);

  useEffect(() => { try { setCep(localStorage.getItem("cep") ?? ""); } catch { /* */ } }, []);
  useEffect(() => { if (validCep) try { localStorage.setItem("cep", validCep); } catch { /* */ } }, [validCep]);
  // Ajusta quantidades acima do estoque
  useEffect(() => {
    quote?.lines.forEach((l) => { if (l.requested && l.quantity < l.requested && l.quantity > 0) setQuantity(l.variantId, l.quantity); });
  }, [quote, setQuantity]);

  if (!ready) return <p className="mt-10 text-pedra">Carregando…</p>;
  if (!items.length) return (
    <div className="mt-10"><p className="text-pedra">Sua sacola está vazia.</p><Link href="/produtos" className="btn-noir mt-6">Ver perfumes</Link></div>
  );

  const hasUnavailable = quote?.lines.some((l) => !l.available);

  return (
    <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
      <ul className="divide-y divide-noir/10 border-y border-noir/10">
        {(quote?.lines ?? items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, available: true }))).map((l) => (
          <li key={l.variantId} className="grid grid-cols-[88px_1fr_auto] gap-5 py-6">
            <div className="relative aspect-[4/5] bg-linho"><ProductImage path={l.image ?? null} alt="" name={l.name ?? "?"} kind={l.productType} sizes="88px" /></div>
            <div>
              {l.brand && <p className="text-sm text-pedra">{l.brand}</p>}
              {l.slug ? <Link href={`/produto/${l.slug}`} className="font-display text-xl">{l.name}</Link> : <span className="text-pedra">Carregando…</span>}
              {l.label && <p className="text-sm text-pedra">{l.label}</p>}
              {l.message && <p className="mt-1 text-sm text-ouro-escuro">{l.message}</p>}
              <div className="mt-3 flex items-center gap-4">
                <div className="flex items-center border border-noir/20">
                  <button className="px-3 py-1" onClick={() => setQuantity(l.variantId, l.quantity - 1)} aria-label="Diminuir">−</button>
                  <span className="preco w-7 text-center">{l.quantity}</span>
                  <button className="px-3 py-1" disabled={l.stock !== undefined && l.quantity >= l.stock} onClick={() => setQuantity(l.variantId, l.quantity + 1)} aria-label="Aumentar">+</button>
                </div>
                <button className="text-sm text-pedra underline-offset-4 hover:underline" onClick={() => remove(l.variantId)}>Remover</button>
              </div>
            </div>
            <p className="preco text-right">{l.totalCents !== undefined ? formatBRL(l.totalCents) : ""}</p>
          </li>
        ))}
      </ul>

      <aside className="h-fit bg-linho p-7">
        <h2 className="font-display text-2xl">Resumo</h2>
        <div className="mt-6 space-y-5">
          <div>
            <label htmlFor="cep" className="label">CEP de entrega</label>
            <input id="cep" className="field" inputMode="numeric" placeholder="00000-000" value={cep} onChange={(e) => setCep(formatCEP(e.target.value))} maxLength={9} />
            {quote?.shippingError && <p className="mt-1 text-sm text-ouro-escuro">{quote.shippingError}</p>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setCoupon(couponInput.trim().toUpperCase() || null); }}>
            <label htmlFor="cupom" className="label">Cupom de desconto</label>
            <div className="flex gap-2">
              <input id="cupom" className="field uppercase" value={couponInput || coupon || ""} onChange={(e) => setCouponInput(e.target.value)} />
              <button className="btn-linha px-4">Aplicar</button>
            </div>
            {quote?.coupon?.error && <p className="mt-1 text-sm text-ouro-escuro">{quote.coupon.error}</p>}
            {coupon && !quote?.coupon?.error && quote?.coupon && <p className="mt-1 text-sm">Cupom {quote.coupon.code} aplicado. <button type="button" className="link" onClick={() => { setCoupon(null); setCouponInput(""); }}>Remover</button></p>}
          </form>
        </div>
        <dl className="preco mt-7 space-y-2 border-t border-noir/15 pt-5">
          <Row k="Subtotal" v={formatBRL(quote?.subtotalCents ?? 0)} />
          {!!quote?.discountCents && <Row k="Desconto" v={`− ${formatBRL(quote.discountCents)}`} />}
          <Row k="Frete" v={quote?.shipping ? (quote.shipping.priceCents === 0 ? "Grátis" : formatBRL(quote.shipping.priceCents)) : "Informe o CEP"} />
          {quote?.shipping && <p className="text-right text-xs text-pedra">{quote.shipping.name}: {quote.shipping.daysMin} a {quote.shipping.daysMax} dias úteis</p>}
          <div className="flex justify-between border-t border-noir/15 pt-3 text-lg"><dt>Total</dt><dd>{formatBRL(quote?.totalCents ?? 0)}</dd></div>
        </dl>
        <Link href="/checkout" aria-disabled={loading || hasUnavailable}
          className={`btn-noir mt-7 w-full ${loading || hasUnavailable ? "pointer-events-none opacity-50" : ""}`}>Finalizar compra</Link>
        {hasUnavailable && <p className="mt-2 text-sm text-ouro-escuro">Remova os itens indisponíveis para continuar.</p>}
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between"><dt className="text-pedra">{k}</dt><dd>{v}</dd></div>;
}
