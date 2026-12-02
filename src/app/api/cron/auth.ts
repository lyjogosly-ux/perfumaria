import { timingSafeEqual } from "node:crypto";

/** A Vercel envia "Authorization: Bearer $CRON_SECRET" nas chamadas de cron. */
export function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
