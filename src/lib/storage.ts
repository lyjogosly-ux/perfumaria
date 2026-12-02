export function publicImageUrl(path: string | null | undefined, bucket = "products"): string | null {
  if (!path) return null;
  if (path.startsWith("https://") || path.startsWith("/")) return path; // URL externa ou arquivo da própria loja (public/)
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
