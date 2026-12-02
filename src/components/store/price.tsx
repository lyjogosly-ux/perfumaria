import { discountPercent, formatBRL } from "@/lib/money";

export function Price({ cents, listCents, from, size = "md" }: { cents: number; listCents?: number | null; from?: boolean; size?: "md" | "lg" }) {
  const off = listCents ? discountPercent(listCents, cents) : 0;
  return (
    <div className="preco flex flex-wrap items-baseline gap-x-2">
      {off > 0 && <span className="text-sm text-pedra line-through">{formatBRL(listCents!)}</span>}
      <span className={size === "lg" ? "text-2xl" : "text-base"}>
        {from && <span className="mr-1 text-sm text-pedra">a partir de</span>}
        {formatBRL(cents)}
      </span>
      {off > 0 && <span className="text-sm text-ouro-escuro">{off}% off</span>}
    </div>
  );
}
