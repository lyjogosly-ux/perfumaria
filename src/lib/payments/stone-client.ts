import "server-only";
import type { StoneConfig } from "../env";
import { assertKeyMatchesEnv } from "./stone-core";

export class StoneApiError extends Error {
  constructor(public status: number, public body: unknown, message?: string) {
    super(message ?? `Stone API respondeu ${status}`);
  }
  /** Resultado desconhecido (timeout/rede/5xx): a cobrança pode ou não ter sido criada. */
  get uncertain() {
    return this.status === 0 || this.status >= 500;
  }
}

type Json = Record<string, unknown>;

export class StoneClient {
  private auth: string;

  constructor(private cfg: StoneConfig) {
    assertKeyMatchesEnv(cfg.env, cfg.secretKey, cfg.publicKey || undefined);
    this.auth = "Basic " + Buffer.from(`${cfg.secretKey}:`).toString("base64");
  }

  private async request<T = Json>(method: string, path: string, body?: unknown, idempotencyKey?: string, attempt = 0): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    let res: Response;
    try {
      res = await fetch(`${this.cfg.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: this.auth,
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        cache: "no-store",
      });
    } catch (e) {
      clearTimeout(timer);
      // GET é seguro para repetir; POST/DELETE só com chave de idempotência
      if (attempt < 2 && (method === "GET" || idempotencyKey)) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        return this.request<T>(method, path, body, idempotencyKey, attempt + 1);
      }
      throw new StoneApiError(0, null, `Falha de comunicação com a Stone: ${(e as Error).message}`);
    }
    clearTimeout(timer);
    const text = await res.text();
    let parsed: unknown = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    if (!res.ok) {
      if (res.status >= 500 && attempt < 2 && (method === "GET" || idempotencyKey)) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        return this.request<T>(method, path, body, idempotencyKey, attempt + 1);
      }
      throw new StoneApiError(res.status, parsed);
    }
    return parsed as T;
  }

  createOrder(payload: unknown, idempotencyKey: string) {
    return this.request("POST", "/orders", payload, idempotencyKey);
  }
  getOrder(orderId: string) {
    return this.request("GET", `/orders/${encodeURIComponent(orderId)}`);
  }
  getCharge(chargeId: string) {
    return this.request("GET", `/charges/${encodeURIComponent(chargeId)}`);
  }
  /** Cancelamento (antes da liquidação) ou estorno. amount em centavos; omitido = total. */
  cancelCharge(chargeId: string, amountCents: number | undefined, idempotencyKey: string) {
    return this.request("DELETE", `/charges/${encodeURIComponent(chargeId)}`, amountCents ? { amount: amountCents } : undefined, idempotencyKey);
  }
  listOrders(params: Record<string, string>) {
    return this.request<{ data?: Json[] }>("GET", `/orders?${new URLSearchParams(params)}`);
  }
  listCharges(params: Record<string, string>) {
    return this.request("GET", `/charges?${new URLSearchParams(params)}`);
  }
}
