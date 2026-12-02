import "server-only";
import { createServiceClient } from "./supabase/service";

/** Rate limit por chave (ex.: "checkout:IP"). Retorna true se permitido. Falha aberta só em erro de infraestrutura. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createServiceClient().rpc("rate_limit_hit", {
    p_key: key, p_limit: limit, p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate_limit_hit falhou", error.message);
    return true;
  }
  return data === true;
}
