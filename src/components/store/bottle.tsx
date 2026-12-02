import Image from "next/image";
import { publicImageUrl } from "@/lib/storage";

/** Foto do produto; sem foto, mostra um frasco desenhado (nunca uma imagem de terceiros). */
export function ProductImage({ path, alt, name, priority, kind, sizes = "(max-width: 768px) 50vw, 25vw" }: {
  path: string | null; alt: string; name: string; priority?: boolean; kind?: string; sizes?: string;
}) {
  const url = publicImageUrl(path);
  if (url) {
    const illustrative = url.startsWith("/ilustracoes/");
    return (
      <>
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" unoptimized={url.endsWith(".svg")} />
        {illustrative && <span className="absolute bottom-2 right-2 bg-white/85 px-1.5 py-0.5 text-[10px] text-pedra">Imagem ilustrativa</span>}
      </>
    );
  }
  return kind && kind !== "perfume" ? <DeviceSketch name={name} /> : <BottleSketch name={name} />;
}

/** Ilustração neutra para acessórios sem foto (nunca imagem de terceiros). */
export function DeviceSketch({ name }: { name: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-linho" aria-hidden>
      <svg viewBox="0 0 120 170" className="h-3/5 w-auto">
        <rect x="30" y="12" width="60" height="146" rx="12" fill="#fff" stroke="#A8834A" strokeWidth="1.2" />
        <rect x="36" y="20" width="22" height="22" rx="6" fill="none" stroke="#A8834A" strokeWidth="1.2" />
        <circle cx="47" cy="31" r="5" fill="none" stroke="#A8834A" strokeWidth="1.2" />
        <text x="60" y="108" textAnchor="middle" fontFamily="var(--font-display)" fontSize="30" fill="#A8834A">{name.trim().charAt(0).toUpperCase()}</text>
      </svg>
    </div>
  );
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
