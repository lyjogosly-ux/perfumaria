import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "../env";

/**
 * Cliente com service_role: IGNORA RLS. Usar somente no servidor, em operações
 * que já validaram permissão (checkout, webhooks, cron, ações administrativas).
 */
export function createServiceClient() {
  return createClient(serverEnv.supabaseUrl, serverEnv.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
