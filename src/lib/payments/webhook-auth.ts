import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab); // tempo constante mesmo com tamanhos diferentes
    return false;
  }
  return timingSafeEqual(ab, bb);
}

/** Valida o cabeçalho Authorization: Basic configurado no webhook do painel Stone. */
export function verifyBasicAuth(header: string | null, user: string, password: string): boolean {
  if (!header || !user || !password) return false;
  const [scheme, value] = header.split(" ");
  if (scheme?.toLowerCase() !== "basic" || !value) return false;
  let decoded = "";
  try {
    decoded = Buffer.from(value, "base64").toString("utf8");
  } catch {
    return false;
  }
  return safeEqual(decoded, `${user}:${password}`);
}

/**
 * Valida assinatura HMAC do corpo, quando enviada (ex.: "sha1=<hex>" / "sha256=<hex>").
 * Retorna null quando o cabeçalho não existe (a autenticação então depende do Basic Auth).
 */
export function verifyHmacSignature(rawBody: string, header: string | null, secret: string): boolean | null {
  if (!header) return null;
  const [algo, sig] = header.includes("=") ? header.split("=", 2) : ["sha1", header];
  if (!["sha1", "sha256"].includes(algo) || !sig) return false;
  const expected = createHmac(algo, secret).update(rawBody, "utf8").digest("hex");
  return safeEqual(expected, sig.toLowerCase());
}
