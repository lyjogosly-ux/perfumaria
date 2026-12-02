import { getPublicSettings, whatsappLink } from "@/lib/settings";
import { ContactForm } from "@/components/store/contact-form";

export const metadata = { title: "Contato" };

export default async function ContactPage() {
  const s = await getPublicSettings();
  const wa = whatsappLink(s.whatsapp);
  const c = s.company;
  return (
    <div className="container-x grid gap-16 py-16 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="text-d-2">Contato</h1>
        <p className="mt-4 max-w-md text-lg text-pedra">Dúvidas sobre um perfume, um pedido ou uma troca? Fale com a gente.</p>
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-noir mt-8">Conversar pelo WhatsApp</a>}
        <dl className="mt-10 space-y-4">
          {c.email && <div><dt className="text-sm text-pedra">E-mail</dt><dd>{c.email}</dd></div>}
          {c.phone && <div><dt className="text-sm text-pedra">Telefone</dt><dd>{c.phone}</dd></div>}
          {c.business_hours && <div><dt className="text-sm text-pedra">Atendimento</dt><dd>{c.business_hours}</dd></div>}
          <div><dt className="text-sm text-pedra">Empresa</dt><dd>{c.legal_name ? `${c.legal_name} — ` : ""}CNPJ {c.cnpj}</dd></div>
          {c.address && <div><dt className="text-sm text-pedra">Endereço</dt><dd>{c.address}</dd></div>}
        </dl>
      </div>
      <ContactForm />
    </div>
  );
}
