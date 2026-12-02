import Link from "next/link";

type Item = { icon: "lock" | "shield" | "card" | "id" | "chat" | "swap" | "data"; title: string; text: string; href?: string };

/**
 * Selos de confiança: só exibe o que está de fato implementado.
 * Itens de pagamento aparecem apenas quando a integração Stone está ativa.
 */
export function TrustSection({ paymentsActive, cnpj, hasWhatsApp }: { paymentsActive: boolean; cnpj: string; hasWhatsApp: boolean }) {
  const items: Item[] = [
    { icon: "lock", title: "Site seguro", text: "Conexão criptografada HTTPS em todas as páginas." },
    ...(paymentsActive ? [
      { icon: "card", title: "Pagamento protegido", text: "Pagamentos processados pela Stone. Os dados do cartão vão direto para a Stone e não ficam na loja." } as Item,
    ] : []),
    { icon: "shield", title: "Proteção de dados", text: "Tratamento de dados conforme a LGPD, com acesso e exclusão pela sua conta.", href: "/politica-de-privacidade" },
    { icon: "id", title: "Empresa identificada", text: `CNPJ ${cnpj}.`, href: "/sobre" },
    ...(hasWhatsApp ? [{ icon: "chat", title: "Atendimento no WhatsApp", text: "Tire dúvidas antes e depois da compra.", href: "/contato" } as Item] : []),
    { icon: "swap", title: "Trocas e devoluções", text: "Arrependimento em até 7 dias após o recebimento.", href: "/trocas-e-devolucoes" },
  ];
  return (
    <section className="border-y border-noir/10 bg-linho" aria-labelledby="seguranca">
      <div className="container-x py-12">
        <h2 id="seguranca" className="text-d-3">Compre com segurança</h2>
        <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => {
            const body = (
              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-noir text-ouro-claro"><Icon name={i.icon} /></span>
                <span><span className="block font-medium">{i.title}</span><span className="text-sm text-pedra">{i.text}</span></span>
              </div>
            );
            return <li key={i.title}>{i.href ? <Link href={i.href} className="block hover:opacity-80">{body}</Link> : body}</li>;
          })}
        </ul>
      </div>
    </section>
  );
}

export function Icon({ name, size = 20 }: { name: Item["icon"]; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "lock": return <svg {...p}><rect x="4.5" y="10.5" width="15" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><path d="M12 14.5v2.5" /></svg>;
    case "shield": return <svg {...p}><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z" /><path d="M8.8 12.2l2.2 2.2 4.2-4.4" /></svg>;
    case "card": return <svg {...p}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 9.5h18" /><path d="M7 14.5h4" /><path d="M16.5 13.2v2.6m-1.3-1.3h2.6" /></svg>;
    case "id": return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2.2" /><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3" /></svg>;
    case "chat": return <svg {...p}><path d="M4 18.5l1.2-3.6A7.5 7.5 0 1 1 8.6 18z" /><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01" /></svg>;
    case "swap": return <svg {...p}><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg>;
    default: return <svg {...p}><path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z" /><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6" /></svg>;
  }
}
