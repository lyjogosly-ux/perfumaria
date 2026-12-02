"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = { variantId: string; quantity: number };
type Cart = {
  items: CartItem[];
  count: number;
  add: (variantId: string, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  coupon: string | null;
  setCoupon: (c: string | null) => void;
  ready: boolean;
};

const CartContext = createContext<Cart | null>(null);
const KEY = "carrinho:v1";

// O carrinho guarda apenas IDs e quantidades. Preços SEMPRE vêm do servidor.
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (Array.isArray(saved.items)) setItems(saved.items.filter((i: CartItem) => typeof i.variantId === "string" && i.quantity > 0).slice(0, 30));
      if (typeof saved.coupon === "string") setCoupon(saved.coupon);
    } catch { /* armazenamento indisponível */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ items, coupon })); } catch { /* ignore */ }
  }, [items, coupon, ready]);

  const add = useCallback((variantId: string, quantity = 1) => {
    setItems((prev) => {
      const found = prev.find((i) => i.variantId === variantId);
      if (found) return prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(10, i.quantity + quantity) } : i));
      return [...prev, { variantId, quantity: Math.min(10, quantity) }];
    });
  }, []);
  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((prev) => quantity <= 0 ? prev.filter((i) => i.variantId !== variantId) : prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(10, quantity) } : i)));
  }, []);
  const remove = useCallback((variantId: string) => setItems((prev) => prev.filter((i) => i.variantId !== variantId)), []);
  const clear = useCallback(() => { setItems([]); setCoupon(null); }, []);

  const value = useMemo(() => ({
    items, count: items.reduce((a, i) => a + i.quantity, 0), add, setQuantity, remove, clear, coupon, setCoupon, ready,
  }), [items, add, setQuantity, remove, clear, coupon, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart fora do CartProvider");
  return ctx;
}
