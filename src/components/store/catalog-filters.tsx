"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Opt = { name: string; slug: string };
const PRICES: [string, string, string][] = [["", "200", "Até R$ 200"], ["200", "400", "R$ 200 a R$ 400"], ["400", "700", "R$ 400 a R$ 700"], ["700", "", "Acima de R$ 700"]];
const VOLUMES = [30, 50, 75, 80, 90, 100, 125, 150, 200];

export function CatalogFilters({ brands, families }: { brands: Opt[]; families: Opt[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);

  const update = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    params.delete("pagina");
    router.push(`${pathname}?${params}`, { scroll: false });
  };
  const toggleList = (key: string, slug: string) => {
    const current = new Set((sp.get(key) ?? "").split(",").filter(Boolean));
    if (current.has(slug)) current.delete(slug);
    else current.add(slug);
    update({ [key]: [...current].join(",") || null });
  };
  const inList = (key: string, slug: string) => (sp.get(key) ?? "").split(",").includes(slug);
  const active = [...sp.keys()].filter((k) => !["ordem", "pagina", "q"].includes(k)).length;

  return (
    <aside>
      <div className="flex items-center justify-between gap-3 lg:block">
        <button className="btn-linha w-full lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open}>
          Filtrar{active ? ` (${active})` : ""}
        </button>
        <label className="sr-only" htmlFor="ordem">Ordenar</label>
        <select id="ordem" className="field w-full lg:mb-8" value={sp.get("ordem") ?? "relevancia"} onChange={(e) => update({ ordem: e.target.value === "relevancia" ? null : e.target.value })}>
          <option value="relevancia">Mais relevantes</option>
          <option value="menor-preco">Menor preço</option>
          <option value="maior-preco">Maior preço</option>
          <option value="novidades">Novidades</option>
          <option value="nome">Nome (A–Z)</option>
        </select>
      </div>

      <div className={`${open ? "block" : "hidden"} mt-6 space-y-8 lg:mt-0 lg:block`}>
        <Group title="Para quem">
          {[["feminino", "Feminino"], ["masculino", "Masculino"], ["unissex", "Unissex"]].map(([v, l]) => (
            <Radio key={v} label={l} checked={sp.get("genero") === v} onChange={() => update({ genero: sp.get("genero") === v ? null : v })} />
          ))}
        </Group>
        <Group title="Origem">
          {[["importado", "Importados"], ["arabe", "Árabes"], ["nacional", "Nacionais"]].map(([v, l]) => (
            <Radio key={v} label={l} checked={sp.get("origem") === v} onChange={() => update({ origem: sp.get("origem") === v ? null : v })} />
          ))}
        </Group>
        <Group title="Família olfativa">
          {families.map((f) => <Check key={f.slug} label={f.name} checked={inList("familia", f.slug)} onChange={() => toggleList("familia", f.slug)} />)}
        </Group>
        {brands.length > 0 && (
          <Group title="Marca">
            <div className="max-h-64 space-y-2 overflow-y-auto pr-2">
              {brands.map((b) => <Check key={b.slug} label={b.name} checked={inList("marca", b.slug)} onChange={() => toggleList("marca", b.slug)} />)}
            </div>
          </Group>
        )}
        <Group title="Preço">
          {PRICES.map(([min, max, label]) => (
            <Radio key={label} label={label} checked={(sp.get("min") ?? "") === min && (sp.get("max") ?? "") === max && !!(min || max)}
              onChange={() => update({ min: min || null, max: max || null })} />
          ))}
        </Group>
        <Group title="Volume">
          <div className="flex flex-wrap gap-2">
            {VOLUMES.map((v) => (
              <button key={v} onClick={() => update({ volume: sp.get("volume") === String(v) ? null : String(v) })} aria-pressed={sp.get("volume") === String(v)}
                className={`border px-3 py-1.5 text-sm ${sp.get("volume") === String(v) ? "border-noir bg-noir text-white" : "border-noir/20 hover:border-noir"}`}>{v} ml</button>
            ))}
          </div>
        </Group>
        <Group title="Disponibilidade">
          <Check label="Somente em estoque" checked={sp.get("estoque") === "1"} onChange={() => update({ estoque: sp.get("estoque") === "1" ? null : "1" })} />
          <Check label="Em promoção" checked={sp.get("promocao") === "1"} onChange={() => update({ promocao: sp.get("promocao") === "1" ? null : "1" })} />
        </Group>
        {active > 0 && <button className="link text-sm" onClick={() => router.push(pathname + (sp.get("q") ? `?q=${encodeURIComponent(sp.get("q")!)}` : ""))}>Limpar filtros</button>}
      </div>
    </aside>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset><legend className="mb-3 font-display text-lg">{title}</legend><div className="space-y-2">{children}</div></fieldset>;
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <label className="flex cursor-pointer items-center gap-3 text-[0.95rem]"><input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-[#A8834A]" />{label}</label>;
}
function Radio({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return <label className="flex cursor-pointer items-center gap-3 text-[0.95rem]"><input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 rounded-full accent-[#A8834A]" />{label}</label>;
}
