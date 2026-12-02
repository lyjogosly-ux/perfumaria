import Link from "next/link";
import { ProductImage } from "./bottle";
import { Price } from "./price";

export type CatalogItem = {
  id: string; name: string; slug: string; brand_name: string | null; concentration: string | null;
  min_price_cents: number; min_list_price_cents: number; in_stock: boolean; volumes: number[]; cover_path: string | null;
  family_name?: string | null; top_notes?: string[];
};

export function ProductCard({ p, priority }: { p: CatalogItem; priority?: boolean }) {
  return (
    <Link href={`/perfume/${p.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-linho">
        <div className="absolute inset-0 transition-transform duration-700 ease-perfume group-hover:scale-[1.03]">
          <ProductImage path={p.cover_path} alt={`${p.name}${p.brand_name ? ` — ${p.brand_name}` : ""}`} name={p.name} priority={priority} />
        </div>
        {!p.in_stock && <span className="absolute left-3 top-3 bg-white px-2.5 py-1 text-xs text-pedra">Esgotado</span>}
      </div>
      <div className="mt-4 space-y-1">
        {p.brand_name && <p className="text-sm text-pedra">{p.brand_name}</p>}
        <h3 className="font-display text-xl leading-snug">{p.name}</h3>
        <p className="text-sm text-pedra">{[p.concentration, p.volumes.map((v) => `${v} ml`).join(" / ")].filter(Boolean).join(", ")}</p>
        <Price cents={p.min_price_cents} listCents={p.min_list_price_cents} from={p.volumes.length > 1} />
      </div>
    </Link>
  );
}
