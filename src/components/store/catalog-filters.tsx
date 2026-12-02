"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Opt = { name: string; slug: string };
type Tree = { name: string; slug: string; children: Opt[] }[];
const PRICES: [string, string, string][] = [["", "50", "Até R$ 49,99"], ["50", "150", "R$ 50 a R$ 149,99"], ["150", "400", "R$ 150 a R$ 399,99"], ["400", "", "R$ 400 ou mais"]];
const VOLUMES = [30, 50, 75, 80, 100, 125, 150, 200];

export function CatalogFilters({ tree, brands, families, models, colors, showPerfume, showPhone }: {
  tree: Tree; brands: Opt[]; families: Opt[]; models: (Opt & { brand: string })[]; colors: string[]; showPerfume: boolean; showPhone: boolean;
}) {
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
  const selectedRoot = tree.find((r) => inList("categoria", r.slug) || r.children.some((c) => inList("categoria", c.slug)));

  return (
    <aside>
      <div className="flex items-center justify-between gap-3 lg:block">
        <button className="btn-linha w-full lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open}>Filtrar{active ? ` (${active})` : ""}</button>
        <label className="sr-only" htmlFor="ordem">Ordenar</label>
        <select id="ordem" className="field w-full lg:mb-8" value={sp.get("ordem") ?? "relevancia"} onChange={(e) => update({ ordem: e.target.value === "relevancia" ? null : e.target.value })}>
          <option value="relevancia">Mais relevantes</option>
          <option value="mais-vendidos">Mais vendidos</option>
          <option value="menor-preco">Menor preço</option>
          <option value="maior-preco">Maior preço</option>
          <option value="novidades">Lançamentos</option>
          <option value="nome">Nome (A–Z)</option>
        </select>
      </div>

      <div className={`${open ? "block" : "hidden"} mt-6 space-y-8 lg:mt-0 lg:block`}>
        <Group title="Categoria">
          {tree.map((r) => (
            <div key={r.slug}>
              <Radio label={r.name} checked={sp.get("categoria") === r.slug} onChange={() => update({ categoria: sp.get("categoria") === r.slug ? null : r.slug })} />
              {selectedRoot?.slug === r.slug && r.children.length > 0 && (
                <div className="ml-6 mt-2 space-y-2">
                  {r.children.map((c) => <Radio key={c.slug} label={c.name} checked={sp.get("categoria") === c.slug} onChange={() => update({ categoria: sp.get("categoria") === c.slug ? r.slug : c.slug })} />)}
                </div>
              )}
            </div>
          ))}
        </Group>

        {showPhone && (
          <>
            <Group title="Compatibilidade">
              {[["apple", "iPhone (Apple)"], ["samsung", "Samsung Galaxy"]].map(([v, l]) => (
                <Radio key={v} label={l} checked={sp.get("compat") === v} onChange={() => update({ compat: sp.get("compat") === v ? null : v, modelo: null })} />
              ))}
            </Group>
            {models.length > 0 && (
              <Group title="Modelo do celular">
                <div className="max-h-56 space-y-2 overflow-y-auto pr-2">
                  {models.filter((m) => !sp.get("compat") || m.brand.toLowerCase() === sp.get("compat")).map((m) => (
                    <Check key={m.slug} label={m.name} checked={inList("modelo", m.slug)} onChange={() => toggleList("modelo", m.slug)} />
                  ))}
                </div>
              </Group>
            )}
          </>
        )}

        {colors.length > 0 && (
          <Group title="Cor">
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <button key={c} onClick={() => toggleList("cor", c)} aria-pressed={inList("cor", c)}
                  className={`border px-3 py-1.5 text-sm ${inList("cor", c) ? "border-noir bg-noir text-white" : "border-noir/20 hover:border-noir"}`}>{c}</button>
              ))}
            </div>
          </Group>
        )}

        {brands.length > 0 && (
          <Group title="Marca">
            <div className="max-h-56 space-y-2 overflow-y-auto pr-2">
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

        {showPerfume && (
          <>
            <Group title="Perfumes para">
              {[["feminino", "Feminino"], ["masculino", "Masculino"], ["unissex", "Unissex"]].map(([v, l]) => (
                <Radio key={v} label={l} checked={sp.get("genero") === v} onChange={() => update({ genero: sp.get("genero") === v ? null : v })} />
              ))}
            </Group>
            <Group title="Origem do perfume">
              {[["importado", "Importados"], ["arabe", "Árabes"], ["nacional", "Nacionais"]].map(([v, l]) => (
                <Radio key={v} label={l} checked={sp.get("origem") === v} onChange={() => update({ origem: sp.get("origem") === v ? null : v })} />
              ))}
            </Group>
            <Group title="Família olfativa">
              {families.map((f) => <Check key={f.slug} label={f.name} checked={inList("familia", f.slug)} onChange={() => toggleList("familia", f.slug)} />)}
            </Group>
            <Group title="Volume">
              <div className="flex flex-wrap gap-2">
                {VOLUMES.map((v) => (
                  <button key={v} onClick={() => update({ volume: sp.get("volume") === String(v) ? null : String(v) })} aria-pressed={sp.get("volume") === String(v)}
                    className={`border px-3 py-1.5 text-sm ${sp.get("volume") === String(v) ? "border-noir bg-noir text-white" : "border-noir/20 hover:border-noir"}`}>{v} ml</button>
                ))}
              </div>
            </Group>
          </>
        )}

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
  return <label className="flex cursor-pointer items-center gap-3 text-[0.95rem]"><input type="radio" checked={checked} onChange={onChange} onClick={() => checked && onChange()} className="h-4 w-4 accent-[#A8834A]" />{label}</label>;
}
