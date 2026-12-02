import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { PAGE_SLUGS } from "@/lib/pages";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await supabase.from("products").select("slug, updated_at").eq("active", true);
  return [
    { url: site, changeFrequency: "daily", priority: 1 },
    { url: `${site}/perfumes`, changeFrequency: "daily", priority: 0.9 },
    ...(data ?? []).map((p) => ({ url: `${site}/perfume/${p.slug}`, lastModified: p.updated_at, priority: 0.8 })),
    ...PAGE_SLUGS.map((s) => ({ url: `${site}/${s}`, priority: 0.3 })),
  ];
}
