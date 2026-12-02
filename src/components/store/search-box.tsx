"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Suggestion = { kind: "produto" | "marca" | "categoria"; label: string; slug: string };

export function SearchBox({ autoFocus, defaultValue = "", compact }: { autoFocus?: boolean; defaultValue?: string; compact?: boolean }) {
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) { setItems([]); return; }
    timer.current = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`).catch(() => null);
      if (res?.ok) setItems((await res.json()).suggestions ?? []);
    }, 180);
  }, [q]);

  const go = (s?: Suggestion) => {
    if (s) router.push(s.kind === "marca" ? `/produtos?marca=${s.slug}` : s.kind === "categoria" ? `/produtos?categoria=${s.slug}` : `/produto/${s.slug}`);
    else if (q.trim()) router.push(`/produtos?q=${encodeURIComponent(q.trim())}`);
    setItems([]);
  };

  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); go(items[active]); }} className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">Buscar perfumes, marcas ou notas</label>
      <input
        id={`${listId}-input`} value={q} onChange={(e) => { setQ(e.target.value); setActive(-1); }} autoFocus={autoFocus}
        placeholder={compact ? "Busque perfumes, capinhas, carregadores, marcas…" : "Busque por produto, marca, modelo de celular ou nota olfativa"}
        className={compact
          ? "w-full rounded-full border border-noir/20 bg-linho/60 py-2.5 pl-5 pr-12 text-[0.95rem] placeholder:text-pedra/80 focus:border-ouro focus:bg-white focus:outline-none"
          : "w-full border-b border-noir bg-transparent py-3 font-display text-2xl placeholder:text-pedra/60 focus:outline-none sm:text-3xl"}
        role="combobox" aria-expanded={items.length > 0} aria-controls={listId} aria-autocomplete="list"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
          if (e.key === "Escape") setItems([]);
        }}
      />
      {compact && (
        <button type="submit" aria-label="Buscar" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-noir text-white hover:bg-ouro-escuro">
          <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="7.5" cy="7.5" r="5.5" /><path d="M12 12l4 4" /></svg>
        </button>
      )}
      {items.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-50 mt-1 border border-noir/10 bg-white shadow-[0_18px_40px_-20px_rgba(0,0,0,.35)]">
          {items.map((s, i) => (
            <li key={`${s.kind}-${s.slug}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); go(s); }}
                className={`flex w-full items-baseline justify-between px-4 py-3 text-left ${i === active ? "bg-linho" : "hover:bg-linho"}`}>
                <span>{s.label}</span><span className="text-xs text-pedra">{s.kind}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
