"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { addressSchema } from "@/lib/validation";
import { isValidCPF, onlyDigits } from "@/lib/br";
import type { FormState } from "../entrar/actions";

async function user() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");
  return { supabase, user };
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user: u } = await user();
  const parsed = z.object({
    full_name: z.string().trim().min(3).max(80),
    cpf: z.string().optional().refine((v) => !v || isValidCPF(v), "CPF inválido"),
    phone: z.string().trim().max(20).optional(),
    marketing_consent: z.string().optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { error } = await supabase.from("profiles").update({
    full_name: parsed.data.full_name, cpf: parsed.data.cpf ? onlyDigits(parsed.data.cpf) : null,
    phone: parsed.data.phone ? onlyDigits(parsed.data.phone) : null, marketing_consent: parsed.data.marketing_consent === "on",
  }).eq("id", u.id);
  if (error) return { error: "Não foi possível salvar." };
  revalidatePath("/conta");
  return { ok: "Dados atualizados." };
}

export async function saveAddress(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user: u } = await user();
  const parsed = addressSchema.extend({ label: z.string().trim().min(1).max(30), is_default: z.string().optional() }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { is_default, ...rest } = parsed.data;
  if (is_default === "on") await supabase.from("addresses").update({ is_default: false }).eq("user_id", u.id);
  const id = fd.get("id");
  const row = { ...rest, is_default: is_default === "on", user_id: u.id };
  const { error } = id ? await supabase.from("addresses").update(row).eq("id", String(id)) : await supabase.from("addresses").insert(row);
  if (error) return { error: "Não foi possível salvar o endereço." };
  revalidatePath("/conta/enderecos");
  return { ok: "Endereço salvo." };
}

export async function deleteAddress(fd: FormData) {
  const { supabase } = await user();
  await supabase.from("addresses").delete().eq("id", String(fd.get("id")));
  revalidatePath("/conta/enderecos");
}

/** LGPD: registra pedido de exclusão (dados fiscais de pedidos são mantidos pelo prazo legal). */
export async function requestDeletion(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user: u } = await user();
  if (fd.get("confirm") !== "EXCLUIR") return { error: "Digite EXCLUIR para confirmar." };
  await supabase.from("privacy_requests").insert({ user_id: u.id, email: u.email!, type: "deletion", details: String(fd.get("details") ?? "").slice(0, 1000) });
  return { ok: "Solicitação registrada. Responderemos pelo seu e-mail em até 15 dias." };
}
