"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { isValidCNPJ, formatCNPJ, onlyDigits } from "@/lib/br";
import { DEFAULT_PAGES, PAGE_SLUGS } from "@/lib/pages";

export type SetState = { error?: string; ok?: string } | null;
const t = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const SCHEMAS = {
  company: z.object({
    cnpj: z.string().refine(isValidCNPJ, "CNPJ inválido").transform((v) => formatCNPJ(v)),
    legal_name: t(150), trade_name: t(120), address: t(300), email: z.string().trim().email("E-mail inválido").or(z.literal("")).transform((v) => v || null),
    phone: t(30), business_hours: t(120),
  }),
  store: z.object({ name: z.string().trim().min(2).max(40), tagline: t(140), instagram: t(80) }),
  whatsapp: z.object({
    number: z.string().transform(onlyDigits).refine((v) => v === "" || (v.length >= 12 && v.length <= 13 && v.startsWith("55")), "Use o formato 55 + DDD + número, ex.: 5511999990000").transform((v) => v || null),
    default_message: z.string().trim().min(3).max(300),
  }),
  payments: z.object({
    pix_enabled: z.string().optional().transform((v) => v === "on"),
    card_enabled: z.string().optional().transform((v) => v === "on"),
    pix_discount_percent: z.coerce.number().min(0).max(30),
    pix_expires_minutes: z.coerce.number().int().min(5).max(1440),
    max_installments: z.coerce.number().int().min(1).max(12),
    min_installment_cents: z.coerce.number().min(0).max(100000).transform((v) => Math.round(v * 100)),
    statement_descriptor: z.string().trim().max(13).regex(/^[A-Za-z0-9 ]*$/, "Descritor: até 13 letras/números").optional().transform((v) => v || null),
  }),
};

export async function saveSettings(_: SetState, fd: FormData): Promise<SetState> {
  const { supabase, user } = await requireAdmin("owner");
  const key = String(fd.get("_key")) as keyof typeof SCHEMAS;
  const schema = SCHEMAS[key];
  if (!schema) return { error: "Configuração inválida" };
  const parsed = schema.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => !k.startsWith("_"))));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("settings").upsert({ key, value: parsed.data, is_public: true, updated_by: user.id, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Configurações salvas." };
}

export async function savePage(_: SetState, fd: FormData): Promise<SetState> {
  const { supabase, user } = await requireAdmin("owner");
  const slug = String(fd.get("slug"));
  if (!PAGE_SLUGS.includes(slug as never)) return { error: "Página inválida" };
  if (fd.get("_reset") === "1") {
    await supabase.from("settings").delete().eq("key", `page:${slug}`);
    revalidatePath(`/${slug}`);
    return { ok: "Texto padrão restaurado." };
  }
  const title = String(fd.get("title") ?? "").trim().slice(0, 100) || DEFAULT_PAGES[slug as keyof typeof DEFAULT_PAGES].title;
  const body = String(fd.get("body") ?? "").slice(0, 30000);
  const { error } = await supabase.from("settings").upsert({ key: `page:${slug}`, value: { title, body }, is_public: true, updated_by: user.id, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  revalidatePath(`/${slug}`);
  return { ok: "Página salva." };
}
