"use client";
/**
 * Tokenização do cartão direto no navegador → Stone.
 * O número do cartão e o CVV NUNCA passam pelo nosso servidor nem são gravados no banco:
 * o backend recebe apenas o token de uso único.
 */
export type CardData = { number: string; holderName: string; expMonth: number; expYear: number; cvv: string };

export async function tokenizeCard(url: string, publicKey: string, card: CardData): Promise<string> {
  const res = await fetch(`${url}?appId=${encodeURIComponent(publicKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "card",
      card: { number: card.number.replace(/\D/g, ""), holder_name: card.holderName.trim().toUpperCase(), exp_month: card.expMonth, exp_year: card.expYear, cvv: card.cvv },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.id !== "string") {
    throw new Error("Não foi possível validar os dados do cartão. Confira número, validade e código de segurança.");
  }
  return body.id;
}

export function luhn(num: string): boolean {
  const d = num.replace(/\D/g, "");
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

export function cardBrand(num: string): string | null {
  const d = num.replace(/\D/g, "");
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return "Elo";
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(606282|3841)/.test(d)) return "Hipercard";
  return null;
}

export const formatCardNumber = (v: string) => v.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
