import Image from "next/image";
import { publicImageUrl } from "@/lib/storage";

/** Foto do produto; sem foto, mostra um frasco desenhado (nunca uma imagem de terceiros). */
export function ProductImage({ path, alt, name, priority, sizes = "(max-width: 768px) 50vw, 25vw" }: {
  path: string | null; alt: string; name: string; priority?: boolean; sizes?: string;
}) {
  const url = publicImageUrl(path);
  if (url) return <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />;
  return <BottleSketch name={name} />;
}

export function BottleSketch({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <div className="absolute inset-0 grid place-items-center bg-linho" aria-hidden>
      <svg viewBox="0 0 120 170" className="h-3/5 w-auto">
        <rect x="50" y="8" width="20" height="18" fill="none" stroke="#A8834A" strokeWidth="1.2" />
        <rect x="46" y="26" width="28" height="10" fill="none" stroke="#A8834A" strokeWidth="1.2" />
        <path d="M22 50 Q22 38 34 38 H86 Q98 38 98 50 V150 Q98 162 86 162 H34 Q22 162 22 150 Z" fill="#fff" stroke="#A8834A" strokeWidth="1.2" />
        <text x="60" y="112" textAnchor="middle" fontFamily="var(--font-display)" fontSize="38" fill="#A8834A">{initial}</text>
      </svg>
    </div>
  );
}
