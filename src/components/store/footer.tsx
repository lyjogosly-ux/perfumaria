import Link from "next/link";
import type { PublicSettings } from "@/lib/settings";

export function Footer({ s }: { s: PublicSettings }) {
  const c = s.company;
  return (
    <footer className="mt-24 bg-noir text-areia">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <p className="font-display text-3xl text-white">{s.store.name}</p>
          {s.store.tagline && <p className="mt-3 max-w-xs text-areia/80">{s.store.tagline}</p>}
          <div className="mt-6 space-y-1 text-sm text-areia/80">
            {c.email && <p>{c.email}</p>}
            {c.phone && <p>{c.phone}</p>}
            {c.business_hours && <p>{c.business_hours}</p>}
          </div>
        </div>
        <FooterCol title="Loja" links={[["/perfumes", "Todos os perfumes"], ["/perfumes?promocao=1", "Promoções"], ["/perfumes?origem=arabe", "Árabes"], ["/perfumes?origem=importado", "Importados"], ["/perfumes?origem=nacional", "Nacionais"]]} />
        <FooterCol title="Ajuda" links={[["/conta/pedidos", "Meus pedidos"], ["/entrega", "Entrega"], ["/trocas-e-devolucoes", "Trocas e devoluções"], ["/perguntas-frequentes", "Perguntas frequentes"], ["/contato", "Contato"]]} />
        <FooterCol title="Institucional" links={[["/sobre", "Sobre"], ["/politica-de-privacidade", "Privacidade"], ["/termos-de-uso", "Termos de uso"]]} />
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-2 py-6 text-xs text-areia/70 sm:flex-row sm:justify-between">
          <p>
            {c.legal_name ? `${c.legal_name} — ` : ""}CNPJ {c.cnpj}
            {c.address ? ` — ${c.address}` : ""}
          </p>
          <p>Pagamentos processados pela Stone. Pix e cartão de crédito.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="font-display text-lg text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map(([href, label]) => <li key={href}><Link href={href} className="text-areia/80 hover:text-ouro-claro">{label}</Link></li>)}
      </ul>
    </div>
  );
}
