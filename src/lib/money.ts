const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata centavos como moeda brasileira: 12990 → "R$ 129,90". */
export function formatBRL(cents: number): string {
  return brl.format((cents || 0) / 100).replace(/ /g, " ");
}

/** Converte "1.299,90" ou "1299.90" ou "1299" em centavos (inteiro). */
export function parseBRLToCents(input: string): number | null {
  const clean = String(input).trim().replace(/[R$\s]/g, "");
  if (!clean) return null;
  let normalized = clean;
  if (clean.includes(",")) normalized = clean.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

export type InstallmentOption = { n: number; valueCents: number };

/** Parcelas sem juros respeitando o valor mínimo de parcela. */
export function installmentOptions(totalCents: number, max: number, minInstallmentCents: number): InstallmentOption[] {
  const out: InstallmentOption[] = [];
  for (let n = 1; n <= Math.max(1, max); n++) {
    if (n > 1 && totalCents / n < minInstallmentCents) break;
    out.push({ n, valueCents: Math.ceil(totalCents / n) });
  }
  return out;
}

export function discountPercent(listCents: number, saleCents: number): number {
  if (!listCents || saleCents >= listCents) return 0;
  return Math.round((1 - saleCents / listCents) * 100);
}
