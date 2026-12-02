import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";

export type CompanySettings = {
  cnpj: string; legal_name: string | null; trade_name: string | null; address: string | null;
  email: string | null; phone: string | null; business_hours: string | null;
};
export type StoreSettings = { name: string; tagline: string | null; instagram: string | null };
export type WhatsAppSettings = { number: string | null; default_message: string };
export type PaymentSettings = {
  pix_enabled: boolean; card_enabled: boolean; pix_discount_percent: number; pix_expires_minutes: number;
  max_installments: number; min_installment_cents: number; statement_descriptor: string | null;
};
export type PublicSettings = {
  company: CompanySettings; store: StoreSettings; whatsapp: WhatsAppSettings; payments: PaymentSettings;
};

const DEFAULTS: PublicSettings = {
  company: { cnpj: "62.381.796/0001-27", legal_name: null, trade_name: null, address: null, email: null, phone: null, business_hours: null },
  store: { name: "Perfumaria", tagline: null, instagram: null },
  whatsapp: { number: null, default_message: "Olá! Gostaria de ajuda para escolher um perfume." },
  payments: { pix_enabled: true, card_enabled: true, pix_discount_percent: 0, pix_expires_minutes: 30, max_installments: 6, min_installment_cents: 5000, statement_descriptor: null },
};

export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("settings").select("key, value").eq("is_public", true);
    const out = structuredClone(DEFAULTS) as PublicSettings;
    for (const row of data ?? []) {
      if (row.key in out) Object.assign(out[row.key as keyof PublicSettings], row.value);
    }
    return out;
  } catch {
    return DEFAULTS;
  }
});

export function whatsappLink(s: WhatsAppSettings, message?: string): string | null {
  const n = (s.number ?? "").replace(/\D/g, "");
  if (n.length < 12) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(message ?? s.default_message)}`;
}
