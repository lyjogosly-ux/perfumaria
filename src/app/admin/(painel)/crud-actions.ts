"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, type AdminRole } from "@/lib/auth";
import { parseBRLToCents } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { onlyDigits } from "@/lib/br";

export type CrudState = { error?: string; ok?: string } | null;

const bool = z.string().optional().transform((v) => v === "on");
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const moneyOpt = z.string().trim().optional().transform((v, ctx) => {
  if (!v) return null;
  const c = parseBRLToCents(v);
  if (c === null) { ctx.addIssue({ code: "custom", message: `Valor inválido: ${v}` }); return z.NEVER; }
  return c;
});
const dateOpt = z.string().optional().transform((v) => (v ? new Date(v).toISOString() : null));
const cep = z.string().transform(onlyDigits).refine((v) => v.length === 8, "CEP deve ter 8 dígitos");

const ENTITIES = {
  brands: {
    role: "manager" as AdminRole, path: "/admin/marcas",
    schema: z.object({ name: z.string().trim().min(1).max(80), origin: z.enum(["importado", "arabe", "nacional", ""]).transform((v) => v || null), description: optText(500), active: bool })
      .transform((d) => ({ ...d, slug: slugify(d.name) })),
  },
  categories: {
    role: "manager" as AdminRole, path: "/admin/marcas",
    schema: z.object({
      name: z.string().trim().min(1).max(60), sort: z.coerce.number().int().default(0), active: bool,
      parent_id: z.string().uuid().or(z.literal("")).optional().transform((v) => v || null),
      slug: z.string().trim().max(60).optional(),
    }).transform((d) => ({ ...d, slug: slugify(d.slug || d.name) })),
  },
  phone_models: {
    role: "manager" as AdminRole, path: "/admin/modelos",
    schema: z.object({
      brand: z.enum(["Apple", "Samsung", "Motorola", "Xiaomi", "Outros"]),
      name: z.string().trim().min(2).max(60), sort: z.coerce.number().int().default(0), active: bool,
    }).transform((d) => ({ ...d, slug: slugify(d.name) })),
  },
  olfactory_families: {
    role: "manager" as AdminRole, path: "/admin/marcas",
    schema: z.object({ name: z.string().trim().min(1).max(60), sort: z.coerce.number().int().default(0), description: optText(300) }).transform((d) => ({ ...d, slug: slugify(d.name) })),
  },
  coupons: {
    role: "manager" as AdminRole, path: "/admin/cupons",
    schema: z.object({
      code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Código: 3 a 30 letras/números, sem espaços"),
      description: optText(200),
      type: z.enum(["percent", "fixed", "free_shipping"]),
      value: z.string().optional(),
      min_order: moneyOpt, max_discount: moneyOpt,
      max_uses: z.string().optional().transform((v) => (v ? Number(v) : null)),
      per_customer_limit: z.coerce.number().int().min(1).max(100).default(1),
      first_purchase_only: bool, starts_at: dateOpt, ends_at: dateOpt, active: bool,
    }).transform((d, ctx) => {
      let value = 0;
      if (d.type === "percent") { value = Number(d.value); if (!(value >= 1 && value <= 100)) ctx.addIssue({ code: "custom", message: "Percentual entre 1 e 100" }); }
      if (d.type === "fixed") { value = parseBRLToCents(d.value ?? "") ?? 0; if (value <= 0) ctx.addIssue({ code: "custom", message: "Informe o valor do desconto" }); }
      return { code: d.code, description: d.description, type: d.type, value, min_order_cents: d.min_order ?? 0, max_discount_cents: d.max_discount,
        max_uses: d.max_uses, per_customer_limit: d.per_customer_limit, first_purchase_only: d.first_purchase_only, starts_at: d.starts_at, ends_at: d.ends_at, active: d.active };
    }),
  },
  shipping_rules: {
    role: "manager" as AdminRole, path: "/admin/frete",
    schema: z.object({
      name: z.string().trim().min(2).max(80), cep_start: cep, cep_end: cep,
      price: z.string().transform((v, ctx) => { const c = parseBRLToCents(v || "0"); if (c === null) { ctx.addIssue({ code: "custom", message: "Preço inválido" }); return z.NEVER; } return c; }),
      extra: moneyOpt, free_above: moneyOpt,
      days_min: z.coerce.number().int().min(0).max(90), days_max: z.coerce.number().int().min(0).max(120), sort: z.coerce.number().int().default(0), active: bool,
    }).refine((d) => d.cep_start <= d.cep_end, "CEP inicial deve ser menor ou igual ao final").refine((d) => d.days_min <= d.days_max, "Prazo mínimo maior que o máximo")
      .transform((d) => ({ name: d.name, cep_start: d.cep_start, cep_end: d.cep_end, price_cents: d.price, price_per_extra_item_cents: d.extra ?? 0,
        free_above_cents: d.free_above, days_min: d.days_min, days_max: d.days_max, sort: d.sort, active: d.active })),
  },
  banners: {
    role: "operator" as AdminRole, path: "/admin/banners",
    schema: z.object({
      placement: z.enum(["hero", "faixa", "vitrine"]), title: z.string().trim().min(2).max(120), subtitle: optText(240),
      cta_label: optText(40), cta_url: optText(300).refine((v) => !v || /^(\/|https:\/\/)/.test(v), "Link deve começar com / ou https://"),
      sort: z.coerce.number().int().default(0), active: bool, starts_at: dateOpt, ends_at: dateOpt,
    }),
  },
} as const;

type Entity = keyof typeof ENTITIES;

export async function saveEntity(_: CrudState, fd: FormData): Promise<CrudState> {
  const entity = fd.get("_entity") as Entity;
  const cfg = ENTITIES[entity];
  if (!cfg) return { error: "Entidade inválida" };
  const { supabase } = await requireAdmin(cfg.role);
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const raw = Object.fromEntries([...fd.entries()].filter(([k, v]) => !k.startsWith("_") && k !== "id" && typeof v === "string"));
  const parsed = cfg.schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const row: Record<string, unknown> = { ...parsed.data };

  if (entity === "banners") {
    for (const [field, input] of [["image_path", "image"], ["image_mobile_path", "image_mobile"]] as const) {
      const f = fd.get(input);
      if (f instanceof File && f.size > 0) {
        if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(f.type) || f.size > 8 * 1024 * 1024) return { error: "Imagem: JPG/PNG/WebP até 8 MB." };
        const path = `${crypto.randomUUID()}.${f.type.split("/")[1].replace("jpeg", "jpg")}`;
        const { error } = await supabase.storage.from("banners").upload(path, f, { contentType: f.type, cacheControl: "31536000" });
        if (error) return { error: `Falha no envio da imagem: ${error.message}` };
        row[field] = path;
      }
    }
  }

  const { error } = id ? await supabase.from(entity).update(row).eq("id", id) : await supabase.from(entity).insert(row);
  if (error) return { error: error.code === "23505" ? "Já existe um registro com esse nome/código." : error.message };
  revalidatePath(cfg.path);
  revalidatePath("/", "layout");
  return { ok: "Salvo." };
}

export async function deleteEntity(fd: FormData) {
  const entity = fd.get("_entity") as Entity;
  const cfg = ENTITIES[entity];
  if (!cfg) return;
  const { supabase } = await requireAdmin(cfg.role === "operator" ? "manager" : cfg.role);
  const id = String(fd.get("id"));
  if (entity === "brands") {
    const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("brand_id", id);
    if (count) { await supabase.from("brands").update({ active: false }).eq("id", id); revalidatePath(cfg.path); return; }
  }
  if (entity === "coupons") {
    const { count } = await supabase.from("coupon_redemptions").select("id", { count: "exact", head: true }).eq("coupon_id", id);
    if (count) { await supabase.from("coupons").update({ active: false }).eq("id", id); revalidatePath(cfg.path); return; }
  }
  if (entity === "banners") {
    const { data } = await supabase.from("banners").select("image_path, image_mobile_path").eq("id", id).single();
    const paths = [data?.image_path, data?.image_mobile_path].filter(Boolean) as string[];
    if (paths.length) await supabase.storage.from("banners").remove(paths);
  }
  await supabase.from(entity).delete().eq("id", id);
  revalidatePath(cfg.path);
}
