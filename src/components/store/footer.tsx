import Link from "next/link";
import type { PublicSettings } from "@/lib/settings";
import { Logo } from "./logo";
import { Icon } from "./trust";

export function Footer({ s, whatsapp, paymentsActive }: { s: PublicSettings; whatsapp: string | null; paymentsActive: boolean }) {
  const c = s.company;
  const pay = s.payments;
  return (
    <footer className="mt-24 bg-noir text-areia">
      <div className="container-x py-14">
        <Logo variant="negativo" className="h-14 w-auto" />
        {s.store.tagline && <p className="mt-4 max-w-md text-areia/80">{s.store.tagline}</p>}
      </div>
      <div className="container-x grid gap-10 border-t border-white/10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <Col title="Institucional" links={[["/sobre", "Sobre nós"], ["/sobre#quem-somos", "Quem somos"], ["/politica-de-privacidade", "Política de privacidade"], ["/termos-de-uso", "Termos de uso"]]} />
        <Col title="Atendimento" links={[["/contato", "Fale conosco"], ["/trocas-e-devolucoes", "Trocas e devoluções"], ["/entrega", "Política de entrega"], ["/conta/pedidos", "Acompanhe seu pedido"], ["/perguntas-frequentes", "Perguntas frequentes"]]} />
        <div>
          <p className="font-display text-lg text-white">Contato</p>
          <ul className="mt-4 space-y-2.5 text-sm text-areia/80">
            {c.phone && <li>WhatsApp: {whatsapp ? <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="hover:text-ouro-claro">{c.phone}</a> : c.phone}</li>}
            {c.email && <li>E-mail: <a href={`mailto:${c.email}`} className="break-all hover:text-ouro-claro">{c.email}</a></li>}
            {c.business_hours && <li>{c.business_hours}</li>}
            {c.address && <li>{c.address}</li>}
          </ul>
        </div>
        <div>
          <p className="font-display text-lg text-white">Pagamento e segurança</p>
          <ul className="mt-4 space-y-2.5 text-sm text-areia/80">
            {paymentsActive ? (
              <>
                <li className="flex items-center gap-2"><Icon name="card" size={16} /> Pagamentos processados pela Stone</li>
                {pay.pix_enabled && <li className="flex items-center gap-2"><Badge>Pix</Badge></li>}
                {pay.card_enabled && <li className="flex items-center gap-2"><Badge>Cartão de crédito</Badge> até {pay.max_installments}x</li>}
              </>
            ) : (
              <li className="flex items-center gap-2"><Icon name="card" size={16} /> Pagamento on-line em ativação (Stone)</li>
            )}
            <li className="flex items-center gap-2"><Icon name="lock" size={16} /> Conexão segura HTTPS</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x space-y-1 py-6 text-xs text-areia/70">
          <p className="text-areia">{s.store.name}</p>
          {c.trade_name && <p>{c.trade_name}{c.legal_name && c.legal_name !== c.trade_name ? ` — ${c.legal_name}` : ""}</p>}
          <p>CNPJ: {c.cnpj}</p>
          <p>Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded border border-areia/30 px-2 py-0.5 text-xs text-white">{children}</span>;
}

function Col({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="font-display text-lg text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map(([href, label]) => <li key={href}><Link href={href} className="text-areia/80 hover:text-ouro-claro">{label}</Link></li>)}
      </ul>
    </div>
  );
}
