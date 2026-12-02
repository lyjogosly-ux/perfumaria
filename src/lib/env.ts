import "server-only";

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ausente: ${name}`);
  return v;
}

export const serverEnv = {
  get supabaseUrl() { return req("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseAnonKey() { return req("NEXT_PUBLIC_SUPABASE_ANON_KEY"); },
  get serviceRoleKey() { return req("SUPABASE_SERVICE_ROLE_KEY"); },
  get siteUrl() { return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  get cronSecret() { return process.env.CRON_SECRET ?? ""; },
};

export const SUPPORTED_STONE_PRODUCTS = ["stone-online-core-v5"] as const;

export type StoneConfig = {
  product: (typeof SUPPORTED_STONE_PRODUCTS)[number];
  env: "sandbox" | "production";
  baseUrl: string;
  secretKey: string;
  publicKey: string;
  webhookUser: string;
  webhookPassword: string;
};

/** Retorna a configuração da Stone ou null se o pagamento ainda não foi habilitado. */
export function getStoneConfig(): StoneConfig | null {
  const product = process.env.STONE_API_PRODUCT as StoneConfig["product"] | undefined;
  if (!product || !SUPPORTED_STONE_PRODUCTS.includes(product)) return null;
  const secretKey = process.env.STONE_SECRET_KEY;
  if (!secretKey) return null;
  return {
    product,
    env: process.env.STONE_ENV === "production" ? "production" : "sandbox",
    baseUrl: (process.env.STONE_API_BASE_URL ?? "https://api.pagar.me/core/v5").replace(/\/$/, ""),
    secretKey,
    publicKey: process.env.NEXT_PUBLIC_STONE_PUBLIC_KEY ?? "",
    webhookUser: process.env.STONE_WEBHOOK_USER ?? "",
    webhookPassword: process.env.STONE_WEBHOOK_PASSWORD ?? "",
  };
}
