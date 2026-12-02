"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export async function toggleFavorite(productId: string): Promise<{ favorite: boolean }> {
  if (!uuid.safeParse(productId).success) return { favorite: false };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { favorite: false };
  const { data: existing } = await supabase.from("favorites").select("product_id").eq("product_id", productId).maybeSingle();
  if (existing) {
    await supabase.from("favorites").delete().eq("product_id", productId).eq("user_id", user.id);
  } else {
    await supabase.from("favorites").insert({ user_id: user.id, product_id: productId });
  }
  revalidatePath("/favoritos");
  return { favorite: !existing };
}
