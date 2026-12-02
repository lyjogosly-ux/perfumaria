"use client";
import { useActionState, useState } from "react";
import { saveProduct } from "@/app/admin/(painel)/produtos/actions";
import type { Lookups } from "@/app/admin/(painel)/produtos/lookups";
import { FormMessage, Submit } from "@/components/ui/form-bits";
import { slugify } from "@/lib/slug";

type V = { id?: string; volume_ml: string; color: string; color_hex: string; option_label: string; sku: string; ean: string; price: string; promo_price: string; promo_ends_at: string; stock: string; low_stock_threshold: string; weight_g: string; active: boolean };
const cents = (c: number | null) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Product = Record<string, any>;

export function ProductForm({ lookups, product, readOnly }: { lookups: Lookups; product?: Product; readOnly?: boolean }) {
  const [state, action] = useActionState(saveProduct, null);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [ptype, setPtype] = useState<string>(product?.product_type ?? "perfume");
  const [models, setModels] = useState<Set<string>>(new Set((product?.product_compat ?? []).map((c: Product) => c.model_id)));
  const isPerfume = ptype === "perfume";
  const [variants, setVariants] = useState<V[]>(
    product?.product_variants?.filter((v: Product) => v.active).sort((a: Product, b: Product) => (a.volume_ml ?? 0) - (b.volume_ml ?? 0)).map((v: Product) => ({
      id: v.id, volume_ml: v.volume_ml ? String(v.volume_ml) : "", color: v.color ?? "", color_hex: v.color_hex ?? "", option_label: v.option_label ?? "", sku: v.sku, ean: v.ean ?? "", price: cents(v.price_cents), promo_price: cents(v.promo_price_cents),
      promo_ends_at: v.promo_ends_at ? v.promo_ends_at.slice(0, 16) : "", stock: String(v.stock), low_stock_threshold: String(v.low_stock_threshold), weight_g: String(v.weight_g), active: v.active,
    })) ?? [{ volume_ml: "", color: "", color_hex: "", option_label: "", sku: "", ean: "", price: "", promo_price: "", promo_ends_at: "", stock: "0", low_stock_threshold: "3", weight_g: "200", active: true }],
  );
  const setV = (i: number, patch: Partial<V>) => setVariants((vs) => vs.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));
  const payload = JSON.stringify(variants.map((v) => ({ ...v, id: v.id || undefined, volume_ml: isPerfume ? v.volume_ml : "", color_hex: !isPerfume && v.color ? v.color_hex : "", promo_ends_at: v.promo_ends_at || null, stock: v.id ? undefined : v.stock })));

  return (
    <form action={action} className="space-y-6 bg-white p-6">
      <fieldset disabled={readOnly} className="space-y-6">
        {product && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="variants" value={payload} />
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-xs text-pedra">Tipo de produto</legend>
          {[["perfume", "Perfume"], ["acessorio", "Acessório para celular"], ["eletronico", "Eletrônico"], ["importado", "Importado diverso"]].map(([v, l]) => (
            <label key={v} className={`cursor-pointer border px-3 py-1.5 text-sm ${ptype === v ? "border-noir bg-noir text-white" : "border-noir/20"}`}>
              <input type="radio" name="product_type" value={v} checked={ptype === v} onChange={() => setPtype(v)} className="sr-only" />{l}
            </label>
          ))}
        </fieldset>
        <div className="grid gap-4 md:grid-cols-2">
          <L t="Nome do produto"><input name="name" className="field" required value={name} onChange={(e) => { setName(e.target.value); if (!product) setSlug(slugify(e.target.value)); }} /></L>
          <L t="Endereço na loja (/produto/...)"><input name="slug" className="field" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} /></L>
          <L t="Marca"><select name="brand_id" className="field" defaultValue={product?.brand_id ?? ""}><option value="">—</option>{lookups.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></L>
          <L t="Categoria / subcategoria"><select name="category_id" className="field" defaultValue={product?.category_id ?? ""}><option value="">—</option>{lookups.categories.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></L>
        </div>
        <div className={isPerfume ? "grid gap-4 md:grid-cols-2" : "hidden"}>
          <L t="Família olfativa"><select name="family_id" className="field" defaultValue={product?.family_id ?? ""}><option value="">—</option>{lookups.families.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></L>
          <L t="Para quem"><select name="gender" className="field" defaultValue={product?.gender ?? ""}><option value="">—</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option><option value="unissex">Unissex</option></select></L>
          <L t="Origem"><select name="origin" className="field" defaultValue={product?.origin ?? ""}><option value="">—</option><option value="importado">Importado</option><option value="arabe">Árabe</option><option value="nacional">Nacional</option></select></L>
          <L t="Concentração"><input name="concentration" list="conc" className="field" defaultValue={product?.concentration ?? ""} placeholder="Eau de Parfum" /><datalist id="conc"><option>Eau de Parfum</option><option>Eau de Toilette</option><option>Parfum</option><option>Extrait de Parfum</option><option>Eau de Cologne</option><option>Body Splash</option></datalist></L>
        </div>
        <L t="Resumo (aparece no topo da página do produto)"><textarea name="short_description" rows={2} maxLength={300} className="field" defaultValue={product?.short_description ?? ""} /></L>
        <L t="Descrição completa"><textarea name="description" rows={6} className="field" defaultValue={product?.description ?? ""} /></L>
        {!isPerfume && (
          <fieldset>
            <legend className="mb-2 text-xs text-pedra">Modelos de celular compatíveis (cadastre novos em Modelos de celular)</legend>
            {["Apple", "Samsung", "Motorola", "Xiaomi", "Outros"].map((brand) => {
              const list = lookups.models.filter((m) => m.brand === brand);
              if (!list.length) return null;
              return (
                <div key={brand} className="mb-3">
                  <p className="mb-1 text-sm">{brand}</p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((m) => (
                      <label key={m.id} className={`cursor-pointer border px-2.5 py-1 text-xs ${models.has(m.id) ? "border-noir bg-noir text-white" : "border-noir/20"}`}>
                        <input type="checkbox" name="models" value={m.id} checked={models.has(m.id)} className="sr-only"
                          onChange={() => { const n = new Set(models); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); setModels(n); }} />{m.name}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </fieldset>
        )}
        <div className={isPerfume ? "grid gap-4 md:grid-cols-3" : "hidden"}>
          <L t="Notas de saída (separe por vírgula)"><textarea name="top_notes" rows={2} className="field" defaultValue={product?.top_notes?.join(", ") ?? ""} /></L>
          <L t="Notas de coração"><textarea name="heart_notes" rows={2} className="field" defaultValue={product?.heart_notes?.join(", ") ?? ""} /></L>
          <L t="Notas de fundo"><textarea name="base_notes" rows={2} className="field" defaultValue={product?.base_notes?.join(", ") ?? ""} /></L>
          <L t="Perfumista"><input name="perfumer" className="field" defaultValue={product?.perfumer ?? ""} /></L>
          <L t="Ano de lançamento"><input name="launch_year" inputMode="numeric" maxLength={4} className="field" defaultValue={product?.launch_year ?? ""} /></L>
        </div>

        <div>
          <h3 className="mb-1 font-display text-xl">Variações, preços e estoque</h3>
          <p className="mb-3 text-xs text-pedra">{isPerfume ? "Uma linha por volume (ml)." : "Uma linha por cor e/ou opção (ex.: Preta; Azul; 1 metro; 2 metros)."}</p>
          <div className="space-y-3">
            {variants.map((v, i) => (
              <div key={v.id ?? i} className="grid gap-2 border border-noir/10 p-3 sm:grid-cols-4 lg:grid-cols-10">
                {isPerfume ? (
                  <L t="ml"><input className="field" inputMode="numeric" value={v.volume_ml} onChange={(e) => setV(i, { volume_ml: e.target.value.replace(/\D/g, "") })} /></L>
                ) : (
                  <>
                    <L t="Cor"><input className="field" value={v.color} onChange={(e) => setV(i, { color: e.target.value })} placeholder="Preta" /></L>
                    <L t="Tom"><input type="color" className="field h-[46px] p-1" value={v.color_hex || "#000000"} onChange={(e) => setV(i, { color_hex: e.target.value })} /></L>
                    <L t="Opção"><input className="field" value={v.option_label} onChange={(e) => setV(i, { option_label: e.target.value })} placeholder="1 metro" /></L>
                  </>
                )}
                <L t="SKU"><input className="field uppercase" value={v.sku} onChange={(e) => setV(i, { sku: e.target.value })} /></L>
                <L t="Preço (R$)"><input className="field" inputMode="decimal" value={v.price} onChange={(e) => setV(i, { price: e.target.value })} placeholder="0,00" /></L>
                <L t="Promo (R$)"><input className="field" inputMode="decimal" value={v.promo_price} onChange={(e) => setV(i, { promo_price: e.target.value })} /></L>
                <L t="Promo até"><input type="datetime-local" className="field px-2" value={v.promo_ends_at} onChange={(e) => setV(i, { promo_ends_at: e.target.value })} /></L>
                <L t={v.id ? "Estoque atual" : "Estoque inicial"}><input className="field" inputMode="numeric" value={v.stock} readOnly={!!v.id} title={v.id ? "Ajuste pela tela Estoque" : undefined} onChange={(e) => setV(i, { stock: e.target.value.replace(/\D/g, "") })} /></L>
                <L t="Alerta abaixo de"><input className="field" inputMode="numeric" value={v.low_stock_threshold} onChange={(e) => setV(i, { low_stock_threshold: e.target.value.replace(/\D/g, "") })} /></L>
                <L t="Peso (g)"><input className="field" inputMode="numeric" value={v.weight_g} onChange={(e) => setV(i, { weight_g: e.target.value.replace(/\D/g, "") })} /></L>
                <div className="flex items-center gap-4 text-sm sm:col-span-4 lg:col-span-10">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={v.active} onChange={(e) => setV(i, { active: e.target.checked })} className="accent-[#A8834A]" /> Variação à venda</label>
                  <L t="EAN (opcional)" inline><input className="field py-1.5" value={v.ean} onChange={(e) => setV(i, { ean: e.target.value })} /></L>
                  {variants.length > 1 && <button type="button" className="ml-auto text-pedra underline" onClick={() => setVariants(variants.filter((_, idx) => idx !== i))}>Remover variação</button>}
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn-linha mt-3 px-4 py-2 text-sm" onClick={() => setVariants([...variants, { volume_ml: "", color: "", color_hex: "", option_label: "", sku: "", ean: "", price: "", promo_price: "", promo_ends_at: "", stock: "0", low_stock_threshold: "3", weight_g: "200", active: true }])}>Adicionar variação</button>
        </div>

        <details className="border-t border-noir/10 pt-4">
          <summary className="cursor-pointer text-sm">SEO (opcional)</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <L t="Título para o Google (até 70)"><input name="seo_title" maxLength={70} className="field" defaultValue={product?.seo_title ?? ""} /></L>
            <L t="Descrição para o Google (até 160)"><input name="seo_description" maxLength={160} className="field" defaultValue={product?.seo_description ?? ""} /></L>
          </div>
        </details>

        <div className="flex flex-wrap gap-6 border-t border-noir/10 pt-4">
          <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={product?.active ?? false} className="accent-[#A8834A]" /> Publicado na loja</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="accent-[#A8834A]" /> Destaque na página inicial</label>
        </div>
        <FormMessage state={state} />
        {!readOnly && <Submit pending="Salvando…" className="btn-noir">Salvar produto</Submit>}
      </fieldset>
    </form>
  );
}

function L({ t, children, inline }: { t: string; children: React.ReactNode; inline?: boolean }) {
  return <label className={inline ? "flex items-center gap-2" : "block"}><span className={inline ? "whitespace-nowrap text-pedra" : "mb-1 block text-xs text-pedra"}>{t}</span>{children}</label>;
}
