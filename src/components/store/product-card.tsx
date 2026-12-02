import Link from "next/link";
import { ProductImage } from "./bottle";
import { Price } from "./price";
import { discountPercent } from "@/lib/money";

export type CatalogItem = {
  id: string; name: string; slug: string; brand_name: string | null; concentration: string | null;
  min_price_cents: number; min_list_price_cents: number; in_stock: boolean; volumes: number[]; cover_path: string | null;
  product_type?: string; category_name?: string | null; colors?: string[]; variant_count?: number;
  family_name?: string | null; top_notes?: string[]; sold?: number;
};

export function ProductCard({ p, priority }: { p: CatalogItem; priority?: boolean }) {
  const isPerfume = (p.product_type ?? "perfume") === "perfume";
  const off = discountPercent(p.min_list_price_cents, p.min_price_cents);
  const detail = isPerfume
    ? [p.concentration, p.volumes.map((v) => `${v} ml`).join(" / ")].filter(Boolean).join(", ")
    : [p.category_name, p.colors?.length ? `${p.colors.length} ${p.colors.length === 1 ? "cor" : "cores"}` : null].filter(Boolean).join(" — ");
  return (
    <Link href={`/produto/${p.slug}`} className="group block bg-white">
      <div className="relative aspect-[4/5] overflow-hidden bg-linho">
        <div className="absolute inset-0 transition-transform duration-700 ease-perfume group-hover:scale-[1.03]">
          <ProductImage path={p.cover_path} alt={`${p.name}${p.brand_name ? ` — ${p.brand_name}` : ""}`} name={p.name} kind={p.product_type} priority={priority} />
        </div>
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1">
          {off > 0 && <span className="bg-ouro px-2 py-0.5 text-xs text-noir">−{off}%</span>}
          {!p.in_stock && <span className="bg-white px-2 py-0.5 text-xs text-pedra">Esgotado</span>}
        </div>
      </div>
      <div className="mt-3 space-y-1 px-0.5">
        {p.brand_name && <p className="text-xs text-pedra">{p.brand_name}</p>}
        <h3 className="line-clamp-2 text-[0.98rem] leading-snug group-hover:text-ouro-escuro">{p.name}</h3>
        {detail && <p className="text-xs text-pedra">{detail}</p>}
        <Price cents={p.min_price_cents} listCents={p.min_list_price_cents} from={isPerfume && p.volumes.length > 1} />
      </div>
    </Link>
  );
}
