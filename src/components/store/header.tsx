"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "./cart-context";
import { SearchBox } from "./search-box";

const NAV = [
  { href: "/perfumes?genero=feminino", label: "Femininos" },
  { href: "/perfumes?genero=masculino", label: "Masculinos" },
  { href: "/perfumes?genero=unissex", label: "Unissex" },
  { href: "/perfumes?origem=arabe", label: "Árabes" },
  { href: "/perfumes?origem=importado", label: "Importados" },
  { href: "/perfumes?origem=nacional", label: "Nacionais" },
];

export function Header({ storeName, loggedIn }: { storeName: string; loggedIn: boolean }) {
  const { count, ready } = useCart();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setOpen(false); setSearchOpen(false); }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-noir/10 bg-white/95 backdrop-blur">
      <div className="container-x flex h-[72px] items-center gap-6">
        <button className="lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-mobile" aria-label="Abrir menu">
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.3"><path d={open ? "M5 5l14 14M19 5L5 19" : "M3 7h18M3 12h18M3 17h18"} /></svg>
        </button>
        <Link href="/" className="font-display text-2xl tracking-tight sm:text-[1.7rem]">{storeName}</Link>
        <nav className="ml-6 hidden gap-6 text-[0.95rem] lg:flex" aria-label="Categorias">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="hover:text-ouro-escuro">{n.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <button onClick={() => setSearchOpen((v) => !v)} aria-label="Buscar" className="hover:text-ouro-escuro">
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.3"><circle cx="10" cy="10" r="6.5" /><path d="M15 15l5 5" /></svg>
          </button>
          <Link href="/favoritos" aria-label="Favoritos" className="hidden hover:text-ouro-escuro sm:block">
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M11 19s-7-4.4-7-9.5A3.9 3.9 0 0 1 11 7a3.9 3.9 0 0 1 7 2.5C18 14.6 11 19 11 19z" /></svg>
          </Link>
          <Link href={loggedIn ? "/conta" : "/entrar"} aria-label={loggedIn ? "Minha conta" : "Entrar"} className="hover:text-ouro-escuro">
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.3"><circle cx="11" cy="8" r="4" /><path d="M3.5 20c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6" /></svg>
          </Link>
          <Link href="/carrinho" aria-label={`Sacola com ${count} itens`} className="relative hover:text-ouro-escuro">
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M4 7h14l-1 13H5z" /><path d="M8 7V5.5a3 3 0 0 1 6 0V7" /></svg>
            {ready && count > 0 && <span className="absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ouro px-1 text-[11px] text-noir">{count}</span>}
          </Link>
        </div>
      </div>
      {searchOpen && (
        <div className="border-t border-noir/10 bg-white py-5">
          <div className="container-x"><SearchBox autoFocus /></div>
        </div>
      )}
      {open && (
        <nav id="menu-mobile" className="border-t border-noir/10 bg-white lg:hidden" aria-label="Menu">
          <ul className="container-x divide-y divide-noir/10">
            {NAV.map((n) => <li key={n.href}><Link href={n.href} className="block py-4 font-display text-xl">{n.label}</Link></li>)}
            <li><Link href="/favoritos" className="block py-4">Favoritos</Link></li>
            <li><Link href="/contato" className="block py-4">Atendimento</Link></li>
          </ul>
        </nav>
      )}
    </header>
  );
}
