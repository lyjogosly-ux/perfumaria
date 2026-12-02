"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { parseBRLToCents } from "@/lib/money";
import { slugify } from "@/lib/slug";

const notes = z.string().max(600).transform((s) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 20));
const money = z.string().trim().transform((v, ctx) => {
  if (!v) return null;
  const c = parseBRLToCents(v);
  if (c === null || c <= 0) { ctx.addIssue({ code: "custom", message: `Preço inválido: ${v}` }); return z.NEVER; }
  return c;
});

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  volume_ml: z.union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(1).max(5000)]).transform((v) => (typeof v === "number" ? v : null)),
  color: z.string().trim().max(40).optional().nullable().transform((v) => v || null),
  color_hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Cor em hexadecimal, ex.: #000000").or(z.literal("")).optional().nullable().transform((v) => v || null),
  option_label: z.string().trim().max(60).optional().nullable().transform((v) => v || null),
  sku: z.string().trim().min(2).max(60),
  ean: z.string().trim().max(20).optional().nullable(),
  price: money,
  promo_price: money,
  promo_ends_at: z.string().optional().nullable(),
  stock: z.coerce.number().int().min(0).max(100000).optional(),
  low_stock_threshold: z.coerce.number().int().min(0).max(1000),
  weight_g: z.coerce.number().int().min(1).max(50000),
  active: z.boolean(),
});

const productSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome").max(120),
  slug: z.string().trim().max(90).optional(),
  brand_id: z.string().uuid().nullable().or(z.literal("").transform(() => null)),
  category_id: z.string().uuid().nullable().or(z.literal("").transform(() => null)),
  family_id: z.string().uuid().nullable().or(z.literal("").transform(() => null)),
  product_type: z.enum(["perfume", "acessorio", "eletronico", "importado"]),
  gender: z.enum(["masculino", "feminino", "unissex", ""]).transform((v) => v || null),
  origin: z.enum(["importado", "arabe", "nacional", ""]).transform((v) => v || null),
  concentration: z.string().trim().max(40).optional(),
  short_description: z.string().trim().max(300).optional(),
  description: z.string().trim().max(8000).optional(),
  top_notes: notes, heart_notes: notes, base_notes: notes,
  perfumer: z.string().trim().max(120).optional(),
  launch_year: z.string().optional().transform((v) => (v && /^\d{4}$/.test(v) ? Number(v) : null)),
  active: z.string().optional().transform((v) => v === "on"),
  featured: z.string().optional().transform((v) => v === "on"),
  seo_title: z.string().trim().max(70).optional(),
  seo_description: z.string().trim().max(160).optional(),
});

export type SaveState = { error?: string; ok?: string } | null;

export async function saveProduct(_: SaveState, fd: FormData): Promise<SaveState> {
  const { supabase } = await requireAdmin("operator");
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const parsed = productSchema.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "models")));
  const modelIds = fd.getAll("models").map(String).filter((m) => z.string().uuid().safeParse(m).success);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  let variants: z.infer<typeof variantSchema>[];
  try {
    const raw = JSON.parse(String(fd.get("variants") ?? "[]"));
    const v = z.array(variantSchema).min(1, "Cadastre ao menos um volume com preço").max(12).safeParse(raw);
    if (!v.success) return { error: v.error.issues[0].message };
    variants = v.data;
  } catch { return { error: "Volumes inválidos" }; }
  const vname = (v: { volume_ml: number | null; color: string | null; option_label: string | null; sku: string }) =>
    [v.volume_ml ? `${v.volume_ml} ml` : null, v.color, v.option_label].filter(Boolean).join(" ") || v.sku;
  for (const v of variants) {
    if (!v.price) return { error: `Informe o preço da variação ${vname(v)}` };
    if (v.promo_price && v.promo_price >= v.price) return { error: `O preço promocional de ${vname(v)} deve ser menor que o preço normal` };
  }
  if (parsed.data.product_type === "perfume" && variants.some((v) => !v.volume_ml)) return { error: "Perfumes precisam do volume (ml) em cada variação." };

  const d = parsed.data;
  const row = { ...d, slug: slugify(d.slug || d.name), concentration: d.concentration || null, short_description: d.short_description || null,
    description: d.description || null, perfumer: d.perfumer || null, seo_title: d.seo_title || null, seo_description: d.seo_description || null };

  const { data: saved, error } = id
    ? await supabase.from("products").update(row).eq("id", id).select("id").single()
    : await supabase.from("products").insert(row).select("id").single();
  if (error || !saved) return { error: error?.code === "23505" ? "Já existe um produto com este endereço (slug)." : `Erro ao salvar: ${error?.message}` };

  const { data: existing } = await supabase.from("product_variants").select("id").eq("product_id", saved.id);
  const keep = new Set(variants.filter((v) => v.id).map((v) => v.id));
  const toDelete = (existing ?? []).filter((e) => !keep.has(e.id)).map((e) => e.id);
  if (toDelete.length) await supabase.from("product_variants").update({ active: false }).in("id", toDelete);

  for (const v of variants) {
    const base = {
      product_id: saved.id, volume_ml: v.volume_ml, color: v.color, color_hex: v.color_hex, option_label: v.option_label, sku: v.sku.toUpperCase(), ean: v.ean || null, price_cents: v.price!, promo_price_cents: v.promo_price,
      promo_ends_at: v.promo_ends_at ? new Date(v.promo_ends_at).toISOString() : null, low_stock_threshold: v.low_stock_threshold, weight_g: v.weight_g, active: v.active,
    };
    // Estoque só é definido na criação; depois, ajustes passam pela tela de estoque (com histórico)
    const res = v.id
      ? await supabase.from("product_variants").update(base).eq("id", v.id)
      : await supabase.from("product_variants").insert({ ...base, stock: v.stock ?? 0 });
    if (res.error) return { error: res.error.code === "23505" ? `SKU ${v.sku} ou variação ${vname(v)} repetida.` : `Erro na variação ${vname(v)}: ${res.error.message}` };
  }

  // Compatibilidade com modelos de celular
  await supabase.from("product_compat").delete().eq("product_id", saved.id);
  if (modelIds.length) await supabase.from("product_compat").insert(modelIds.map((model_id) => ({ product_id: saved.id, model_id })));

  revalidatePath("/admin/produtos");
  revalidatePath(`/produto/${row.slug}`);
  if (!id) redirect(`/admin/produtos/${saved.id}?criado=1`);
  return { ok: "Produto salvo." };
}

export async function deleteProduct(fd: FormData) {
  const { supabase } = await requireAdmin("manager");
  const id = String(fd.get("id"));
  const { count } = await supabase.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (count) {
    // Com vendas: apenas desativa, preservando relatórios
    await supabase.from("products").update({ active: false }).eq("id", id);
  } else {
    const { data: imgs } = await supabase.from("product_images").select("path").eq("product_id", id);
    if (imgs?.length) await supabase.storage.from("products").remove(imgs.map((i) => i.path));
    await supabase.from("products").delete().eq("id", id);
  }
  revalidatePath("/admin/produtos");
  redirect("/admin/produtos");
}

const MIME: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };

export async function uploadImages(_: SaveState, fd: FormData): Promise<SaveState> {
  const { supabase } = await requireAdmin("operator");
  const productId = z.string().uuid().parse(fd.get("product_id"));
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Selecione ao menos uma imagem." };
  const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", productId);
  let sort = count ?? 0;
  for (const f of files.slice(0, 10)) {
    const ext = MIME[f.type];
    if (!ext) return { error: `${f.name}: use JPG, PNG, WebP ou AVIF.` };
    if (f.size > 5 * 1024 * 1024) return { error: `${f.name}: máximo de 5 MB por imagem.` };
    const path = `${productId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("products").upload(path, f, { contentType: f.type, cacheControl: "31536000" });
    if (error) return { error: `Falha ao enviar ${f.name}: ${error.message}` };
    await supabase.from("product_images").insert({ product_id: productId, path, alt: String(fd.get("alt") || "") || null, sort: sort++ });
  }
  revalidatePath(`/admin/produtos/${productId}`);
  return { ok: "Imagens enviadas." };
}

export async function updateImage(fd: FormData) {
  const { supabase } = await requireAdmin("operator");
  const id = z.string().uuid().parse(fd.get("id"));
  const productId = String(fd.get("product_id"));
  const action = fd.get("action");
  if (action === "delete") {
    const { data } = await supabase.from("product_images").select("path").eq("id", id).single();
    if (data) await supabase.storage.from("products").remove([data.path]);
    await supabase.from("product_images").delete().eq("id", id);
  } else if (action === "first") {
    const { data: all } = await supabase.from("product_images").select("id").eq("product_id", productId).order("sort");
    const ordered = [id, ...(all ?? []).map((i) => i.id).filter((x) => x !== id)];
    for (const [i, imgId] of ordered.entries()) await supabase.from("product_images").update({ sort: i }).eq("id", imgId);
  } else if (action === "alt") {
    await supabase.from("product_images").update({ alt: String(fd.get("alt") ?? "").slice(0, 200) }).eq("id", id);
  }
  revalidatePath(`/admin/produtos/${productId}`);
}
