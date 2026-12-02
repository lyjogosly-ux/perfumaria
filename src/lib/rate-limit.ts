import "server-only";
import { createServiceClient } from "./supabase/service";

/** Rate limit por chave (ex.: "checkout:IP"). Retorna true se permitido. Falha aberta só em erro de infraestrutura. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await createServiceClient().rpc("rate_limit_hit", {
      p_key: key, p_limit: limit, p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    return data === true;
  } catch (e) {
    console.error("rate limit indisponível (verifique SUPABASE_SERVICE_ROLE_KEY)", (e as Error).message);
    return true;
  }
}
