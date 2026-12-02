import "server-only";
import { createServiceClient } from "./supabase/service";
import { clientIp } from "./request";

/** Registro explícito de ações administrativas (além dos gatilhos automáticos do banco). */
export async function audit(actorId: string | null, action: string, entity: string, entityId: string | null, data?: unknown) {
  try {
    await createServiceClient().from("audit_logs").insert({
      actor_id: actorId, action, entity, entity_id: entityId, new_data: data ?? null, ip: await clientIp(),
    });
  } catch (e) {
    console.error("auditoria indisponível (verifique SUPABASE_SERVICE_ROLE_KEY)", (e as Error).message);
  }
}
