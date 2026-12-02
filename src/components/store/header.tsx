"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./cart-context";
import { SearchBox } from "./search-box";
import { Logo } from "./logo";

export type NavGroup = { label: string; href: string; links: [string, string][] };

export function Header({ loggedIn, nav, whatsapp, phone }: { loggedIn: boolean; nav: NavGroup[]; whatsapp: string | null; phone: string | null }) {
  const { count, ready } = useCart();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <header className="sticky top-0 z-40 bg-white shadow-[0_1px_0_rgba(0,0,0,.08)]">
      <div className="bg-noir text-[13px] text-areia">
        <div className="container-x flex h-9 items-center justify-between gap-4">
          <p className="truncate">Sofisticação, tecnologia e qualidade em um só lugar.</p>
          {whatsapp && phone && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="hidden shrink-0 hover:text-ouro-claro sm:block">Atendimento pelo WhatsApp {phone}</a>}
        </div>
      </div>

      <div className="container-x flex h-[76px] items-center gap-4 lg:gap-8">
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-mobile" aria-label="Abrir menu">
          <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.4"><path d={open ? "M6 6l14 14M20 6L6 20" : "M3 7h20M3 13h20M3 19h20"} /></svg>
        </button>
        <Link href="/" aria-label="PRIME Perfumaria e Importados — início" className="shrink-0"><Logo className="h-10 w-auto sm:h-12" /></Link>
        <div className="hidden flex-1 lg:block"><SearchBox compact /></div>
        <div className="ml-auto flex items-center gap-5 lg:ml-0">
          <Link href={loggedIn ? "/conta" : "/entrar"} className="flex items-center gap-2 hover:text-ouro-escuro">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden><circle cx="12" cy="8.5" r="4" /><path d="M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6" /></svg>
            <span className="hidden text-sm leading-tight xl:block">{loggedIn ? "Minha conta" : <>Entrar<br /><span className="text-pedra">ou cadastrar</span></>}</span>
          </Link>
          <Link href="/favoritos" aria-label="Favoritos" className="hidden hover:text-ouro-escuro sm:block">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" /></svg>
          </Link>
          <Link href="/carrinho" aria-label={`Carrinho com ${count} itens`} className="relative hover:text-ouro-escuro">
            <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M4.5 8h17l-1.2 13H5.7z" /><path d="M9 8V6.3a4 4 0 0 1 8 0V8" /></svg>
            {ready && count > 0 && <span className="absolute -right-2 -top-1.5 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-ouro px-1 text-[11px] text-noir">{count}</span>}
          </Link>
        </div>
      </div>
      <div className="container-x pb-3 lg:hidden"><SearchBox compact /></div>

      <nav className="hidden border-t border-noir/10 lg:block" aria-label="Categorias">
        <ul className="container-x flex items-center gap-1">
          {nav.map((g) => (
            <li key={g.label} className="group relative">
              <Link href={g.href} className="block px-4 py-3 text-[0.95rem] hover:text-ouro-escuro group-focus-within:text-ouro-escuro">{g.label}</Link>
              {g.links.length > 0 && (
                <div className="invisible absolute left-0 top-full z-50 min-w-[260px] border border-noir/10 bg-white py-3 opacity-0 shadow-[0_24px_48px_-24px_rgba(0,0,0,.35)] transition-opacity duration-200 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  {g.links.map(([href, label]) => <Link key={href} href={href} className="block px-5 py-2 text-sm hover:bg-linho">{label}</Link>)}
                  <Link href={g.href} className="mt-1 block border-t border-noir/10 px-5 pt-3 text-sm text-ouro-escuro">Ver tudo em {g.label}</Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {open && (
        <nav id="menu-mobile" className="max-h-[75vh] overflow-y-auto border-t border-noir/10 bg-white lg:hidden" aria-label="Menu">
          <ul className="container-x divide-y divide-noir/10">
            {nav.map((g) => (
              <li key={g.label}>
                <button className="flex w-full items-center justify-between py-4 text-left font-display text-xl" aria-expanded={expanded === g.label} onClick={() => setExpanded(expanded === g.label ? null : g.label)}>
                  {g.label}<span aria-hidden className="text-ouro">{expanded === g.label ? "−" : "+"}</span>
                </button>
                {expanded === g.label && (
                  <ul className="pb-4">
                    <li><Link href={g.href} className="block py-2 text-ouro-escuro">Ver tudo</Link></li>
                    {g.links.map(([href, label]) => <li key={href}><Link href={href} className="block py-2">{label}</Link></li>)}
                  </ul>
                )}
              </li>
            ))}
            <li><Link href="/conta/pedidos" className="block py-4">Acompanhe seu pedido</Link></li>
            <li><Link href="/contato" className="block py-4">Fale conosco</Link></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
