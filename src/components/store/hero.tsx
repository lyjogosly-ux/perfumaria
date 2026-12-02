"use client";
import Link from "next/link";
import { useState } from "react";

type Slide = { title: string; text: string; cta: string; href: string; tone: "noir" | "linho" | "ouro"; art: "perfume" | "iphone" | "galaxy" };

const SLIDES: Slide[] = [
  { title: "Perfumes importados", text: "Árabes, importados e nacionais, com notas olfativas detalhadas para você escolher pelo que gosta de sentir.", cta: "Ver perfumaria", href: "/produtos?categoria=perfumaria", tone: "noir", art: "perfume" },
  { title: "Acessórios para iPhone", text: "Capinhas, películas, carregadores, cabos e linha compatível com MagSafe.", cta: "Ver acessórios para iPhone", href: "/produtos?categoria=acessorios-iphone", tone: "linho", art: "iphone" },
  { title: "Acessórios para Samsung", text: "Proteção, energia e som para a linha Galaxy.", cta: "Ver acessórios para Samsung", href: "/produtos?categoria=acessorios-samsung", tone: "ouro", art: "galaxy" },
];

/** Banner principal padrão (usado enquanto não há banners com foto cadastrados no painel). */
export function DefaultHero() {
  const [i, setI] = useState(0);
  const s = SLIDES[i];
  const tones = { noir: "bg-noir text-white", linho: "bg-linho text-noir", ouro: "bg-[#E9DFCE] text-noir" };
  return (
    <section className={`relative overflow-hidden ${tones[s.tone]}`} aria-roledescription="carrossel" aria-label="Destaques">
      <div className="container-x grid min-h-[420px] items-center gap-8 py-12 md:grid-cols-[1.1fr_1fr] md:py-16">
        <div key={s.title} className="animate-evapora">
          <h1 className="text-d-2">{s.title}</h1>
          <p className={`mt-4 max-w-md text-lg ${s.tone === "noir" ? "text-areia" : "text-pedra"}`}>{s.text}</p>
          <Link href={s.href} className={`${s.tone === "noir" ? "btn-ouro" : "btn-noir"} mt-8`}>{s.cta}</Link>
        </div>
        <div className="hidden justify-center md:flex" aria-hidden><Art kind={s.art} dark={s.tone === "noir"} /></div>
      </div>
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
        {SLIDES.map((x, idx) => (
          <button key={x.title} onClick={() => setI(idx)} aria-label={`Mostrar: ${x.title}`} aria-current={idx === i}
            className={`h-[3px] w-10 ${idx === i ? "bg-ouro" : s.tone === "noir" ? "bg-white/40" : "bg-noir/25"}`} />
        ))}
      </div>
      <button onClick={() => setI((i + SLIDES.length - 1) % SLIDES.length)} aria-label="Anterior" className="absolute left-3 top-1/2 hidden -translate-y-1/2 p-3 opacity-60 hover:opacity-100 md:block">‹</button>
      <button onClick={() => setI((i + 1) % SLIDES.length)} aria-label="Próximo" className="absolute right-3 top-1/2 hidden -translate-y-1/2 p-3 opacity-60 hover:opacity-100 md:block">›</button>
    </section>
  );
}

function Art({ kind, dark }: { kind: Slide["art"]; dark: boolean }) {
  const gold = "#C9A867";
  if (kind === "perfume") {
    return (
      <svg viewBox="0 0 260 300" className="h-72 w-auto">
        <path d="M130 10 L250 150 L130 290 L10 150 Z" fill="none" stroke={gold} strokeWidth="2" />
        <rect x="112" y="64" width="36" height="26" fill="none" stroke={gold} strokeWidth="2" />
        <rect x="104" y="90" width="52" height="14" fill={gold} />
        <path d="M70 128 Q70 110 88 110 H172 Q190 110 190 128 V228 Q190 246 172 246 H88 Q70 246 70 228 Z" fill={dark ? "#111" : "#fff"} stroke={gold} strokeWidth="2" />
        <text x="130" y="190" textAnchor="middle" fontFamily="var(--font-display)" fontSize="40" fill={gold}>P</text>
      </svg>
    );
  }
  const camera = kind === "iphone"
    ? <><rect x="92" y="40" width="46" height="46" rx="12" fill="none" stroke={gold} strokeWidth="2" /><circle cx="106" cy="54" r="7" fill="none" stroke={gold} strokeWidth="2" /><circle cx="124" cy="72" r="7" fill="none" stroke={gold} strokeWidth="2" /></>
    : <><circle cx="102" cy="52" r="8" fill="none" stroke={gold} strokeWidth="2" /><circle cx="102" cy="76" r="8" fill="none" stroke={gold} strokeWidth="2" /><circle cx="102" cy="100" r="8" fill="none" stroke={gold} strokeWidth="2" /></>;
  return (
    <svg viewBox="0 0 260 300" className="h-72 w-auto">
      <rect x="80" y="24" width="120" height="252" rx={kind === "iphone" ? 26 : 16} fill="#fff" stroke={gold} strokeWidth="2" />
      {camera}
      <path d="M60 210 q-30 30 0 60" fill="none" stroke={gold} strokeWidth="2" />
      <rect x="30" y="250" width="44" height="22" rx="5" fill="none" stroke={gold} strokeWidth="2" />
    </svg>
  );
}
