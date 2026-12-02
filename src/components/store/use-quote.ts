"use client";
import { useEffect, useState } from "react";
import type { CartItem } from "./cart-context";

export type QuoteLine = {
  variantId: string; available: boolean; quantity: number; requested?: number; stock?: number; name?: string; slug?: string;
  brand?: string | null; volumeMl?: number | null; label?: string | null; productType?: string; unitCents?: number; listCents?: number; totalCents?: number; image?: string | null; message?: string | null;
};
export type Quote = {
  lines: QuoteLine[]; subtotalCents: number; discountCents: number; totalCents: number; loggedIn: boolean;
  coupon: { code: string; discountCents: number; freeShipping: boolean; error: string | null } | null;
  shipping: { name: string; priceCents: number; daysMin: number; daysMax: number } | null; shippingError: string | null;
  payments: { pix_enabled: boolean; card_enabled: boolean; pix_discount_percent: number; max_installments: number; min_installment_cents: number } | null;
};

/** Busca no servidor os preços/estoque atuais do carrinho. */
export function useQuote(items: CartItem[], ready: boolean, cep: string | null, coupon: string | null) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify([items, cep, coupon]);
  useEffect(() => {
    if (!ready) return;
    if (!items.length) { setQuote(null); return; }
    const ctrl = new AbortController();
    setLoading(true);
    fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, cep, coupon }), signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null)).then((q) => { if (q) setQuote(q); }).catch(() => null).finally(() => setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  return { quote, loading };
}
