import Link from "next/link";

type Tier = { label: string; notes: string[]; href?: string; hint?: string };

/**
 * Pirâmide olfativa: saída (topo, mais estreita), coração e fundo (base, mais larga).
 * Na home funciona como navegação por família; na página do produto mostra as notas.
 */
export function NotesPyramid({ tiers, animate = false, dark = false }: { tiers: [Tier, Tier, Tier]; animate?: boolean; dark?: boolean }) {
  const widths = ["58%", "79%", "100%"];
  return (
    <ol className="flex flex-col items-center gap-[3px]" aria-label="Pirâmide olfativa">
      {tiers.map((t, i) => {
        const inner = (
          <div
            className={`relative px-6 py-5 text-center transition-colors duration-500 sm:px-10 ${dark ? "bg-white/[0.04] hover:bg-ouro/15" : "bg-linho"} ${animate ? "animate-evapora" : ""}`}
            style={{ clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)", animationDelay: animate ? `${300 + i * 380}ms` : undefined }}
          >
            <p className={`text-sm ${dark ? "text-ouro-claro" : "text-ouro-escuro"}`}>{t.label}</p>
            <p className={`mt-1 font-display text-lg leading-snug sm:text-2xl ${dark ? "text-white" : ""}`}>
              {t.notes.length ? t.notes.join(", ") : "—"}
            </p>
            {t.hint && <p className={`mt-1 text-xs ${dark ? "text-areia/70" : "text-pedra"}`}>{t.hint}</p>}
          </div>
        );
        return (
          <li key={t.label} style={{ width: widths[i] }}>
            {t.href ? <Link href={t.href} className="block">{inner}</Link> : inner}
          </li>
        );
      })}
    </ol>
  );
}
