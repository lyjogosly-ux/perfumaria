"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

export async function adjustStock(_: { error?: string; ok?: string } | null, fd: FormData) {
  const { supabase } = await requireAdmin("operator");
  const parsed = z.object({
    variant_id: z.string().uuid(),
    mode: z.enum(["add", "remove", "set"]),
    qty: z.coerce.number().int().min(0).max(100000),
    current: z.coerce.number().int(),
    note: z.string().trim().min(3, "Informe o motivo (ex.: nota fiscal de entrada, avaria)").max(200),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const delta = d.mode === "add" ? d.qty : d.mode === "remove" ? -d.qty : d.qty - d.current;
  if (delta === 0) return { error: "Nenhuma alteração." };
  const { data, error } = await supabase.rpc("admin_adjust_stock", { p_variant_id: d.variant_id, p_delta: delta, p_note: d.note });
  if (error) return { error: error.message.includes("ESTOQUE_NEGATIVO") ? "O estoque não pode ficar negativo." : error.message };
  revalidatePath("/admin/estoque");
  return { ok: `Estoque atualizado: ${data} un.` };
}
