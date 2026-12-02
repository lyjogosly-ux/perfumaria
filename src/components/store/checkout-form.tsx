"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "./cart-context";
import { useQuote } from "./use-quote";
import { tokenizeCard, luhn, cardBrand, formatCardNumber } from "./card-tokenizer";
import { formatBRL, installmentOptions } from "@/lib/money";
import { formatCEP, formatCPF, formatPhone, isValidCPF, UFS } from "@/lib/br";

type Address = { id: string; label: string; recipient: string; cep: string; street: string; number: string; complement: string | null; district: string; city: string; state: string };
const emptyAddress = { recipient: "", cep: "", street: "", number: "", complement: "", district: "", city: "", state: "SP" };

export function CheckoutForm(props: {
  email: string; emailConfirmed: boolean; profile: { full_name: string | null; cpf: string | null; phone: string | null };
  addresses: Address[]; paymentsReady: boolean; publicKey: string; tokenizeUrl: string; whatsapp: string | null;
}) {
  const { items, ready, coupon, clear } = useCart();
  const router = useRouter();
  const [customer, setCustomer] = useState({ name: props.profile.full_name ?? "", cpf: formatCPF(props.profile.cpf ?? ""), phone: formatPhone(props.profile.phone ?? "") });
  const [addressId, setAddressId] = useState<string | "novo">(props.addresses[0]?.id ?? "novo");
  const [addr, setAddr] = useState(emptyAddress);
  const [saveAddress, setSaveAddress] = useState(true);
  const [method, setMethod] = useState<"pix" | "credit_card">("pix");
  const [card, setCard] = useState({ number: "", holderName: "", exp: "", cvv: "" });
  const [installments, setInstallments] = useState(1);
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Uma chave por tentativa de checkout: cliques repetidos não criam pedidos duplicados
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const address = addressId === "novo" ? addr : props.addresses.find((a) => a.id === addressId)!;
  const cep = address?.cep?.replace(/\D/g, "").length === 8 ? address.cep : null;
  const { quote } = useQuote(items, ready, cep, coupon);
  const pay = quote?.payments;

  useEffect(() => { if (pay && !pay.pix_enabled && pay.card_enabled) setMethod("credit_card"); }, [pay]);

  const pixDiscount = method === "pix" && pay?.pix_discount_percent ? Math.floor((quote!.subtotalCents - quote!.discountCents) * pay.pix_discount_percent / 100) : 0;
  const total = (quote?.totalCents ?? 0) - pixDiscount;
  const options = useMemo(() => installmentOptions(total, pay?.max_installments ?? 1, pay?.min_installment_cents ?? 0), [total, pay]);

  async function lookupCep(v: string) {
    const d = v.replace(/\D/g, "");
    if (d.length !== 8) return;
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json()).catch(() => null);
    if (r && !r.erro) setAddr((a) => ({ ...a, street: r.logradouro || a.street, district: r.bairro || a.district, city: r.localidade || a.city, state: r.uf || a.state }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidCPF(customer.cpf)) return setError("CPF inválido.");
    if (!quote?.shipping) return setError(quote?.shippingError ?? "Informe um endereço com CEP válido.");
    if (!accept) return setError("É preciso aceitar os termos de uso e a política de privacidade.");

    let cardToken: string | undefined;
    setSubmitting(true);
    try {
      if (method === "credit_card") {
        const [mm, yy] = card.exp.split("/").map((x) => Number(x));
        if (!luhn(card.number)) throw new Error("Número do cartão inválido.");
        if (!mm || mm > 12 || !yy) throw new Error("Validade inválida. Use MM/AA.");
        if (!/^\d{3,4}$/.test(card.cvv)) throw new Error("Código de segurança inválido.");
        cardToken = await tokenizeCard(props.tokenizeUrl, props.publicKey, { number: card.number, holderName: card.holderName, expMonth: mm, expYear: yy < 100 ? 2000 + yy : yy, cvv: card.cvv });
      }
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey, items, coupon, customer, saveAddress: addressId === "novo" && saveAddress,
          address: { recipient: address.recipient, cep: address.cep, street: address.street, number: address.number, complement: address.complement || null, district: address.district, city: address.city, state: address.state },
          paymentMethod: method, installments: method === "pix" ? 1 : installments, cardToken, acceptTerms: true,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.orderId) {
        clear();
        const failed = body.payment && !body.payment.ok;
        router.push(`/pedido/${body.orderId}${failed ? `?falha=${encodeURIComponent(body.payment.message ?? "")}` : ""}`);
        return;
      }
      throw new Error(body.error ?? "Não foi possível concluir. Tente novamente.");
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    } finally {
      setCard((c) => ({ ...c, cvv: "" }));
    }
  }

  if (!ready) return <p className="mt-10 text-pedra">Carregando…</p>;
  if (!items.length) return <div className="mt-10"><p className="text-pedra">Sua sacola está vazia.</p><Link href="/produtos" className="btn-noir mt-6">Ver perfumes</Link></div>;
  if (!props.emailConfirmed) return <p className="mt-10 max-w-lg border border-ouro/50 bg-linho p-6">Confirme seu e-mail pelo link que enviamos para <b>{props.email}</b> e volte para finalizar a compra.</p>;

  return (
    <form onSubmit={submit} className="mt-10 grid gap-12 lg:grid-cols-[1fr_400px]" noValidate>
      <div className="space-y-12">
        <Section n="1" title="Seus dados">
          <p className="mb-4 text-sm text-pedra">Pedido vinculado a {props.email}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome completo" className="sm:col-span-2"><input className="field" autoComplete="name" required value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} /></Field>
            <Field label="CPF"><input className="field" inputMode="numeric" required value={customer.cpf} onChange={(e) => setCustomer({ ...customer, cpf: formatCPF(e.target.value) })} /></Field>
            <Field label="Celular (WhatsApp)"><input className="field" inputMode="tel" autoComplete="tel" required value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: formatPhone(e.target.value) })} /></Field>
          </div>
        </Section>

        <Section n="2" title="Entrega">
          {props.addresses.length > 0 && (
            <div className="mb-5 space-y-2">
              {props.addresses.map((a) => (
                <label key={a.id} className={`flex cursor-pointer gap-3 border p-4 ${addressId === a.id ? "border-noir" : "border-noir/15"}`}>
                  <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddressId(a.id)} className="mt-1 accent-[#A8834A]" />
                  <span><b className="font-normal">{a.label}</b> — {a.street}, {a.number}{a.complement ? `, ${a.complement}` : ""}, {a.district}, {a.city}/{a.state} — {formatCEP(a.cep)}</span>
                </label>
              ))}
              <label className={`flex cursor-pointer gap-3 border p-4 ${addressId === "novo" ? "border-noir" : "border-noir/15"}`}>
                <input type="radio" name="addr" checked={addressId === "novo"} onChange={() => setAddressId("novo")} className="accent-[#A8834A]" /> Novo endereço
              </label>
            </div>
          )}
          {addressId === "novo" && (
            <div className="grid gap-4 sm:grid-cols-6">
              <Field label="CEP" className="sm:col-span-2"><input className="field" inputMode="numeric" autoComplete="postal-code" value={addr.cep} maxLength={9}
                onChange={(e) => { const v = formatCEP(e.target.value); setAddr({ ...addr, cep: v }); lookupCep(v); }} /></Field>
              <Field label="Quem recebe" className="sm:col-span-4"><input className="field" value={addr.recipient} onChange={(e) => setAddr({ ...addr, recipient: e.target.value })} /></Field>
              <Field label="Rua" className="sm:col-span-4"><input className="field" autoComplete="address-line1" value={addr.street} onChange={(e) => setAddr({ ...addr, street: e.target.value })} /></Field>
              <Field label="Número" className="sm:col-span-2"><input className="field" value={addr.number} onChange={(e) => setAddr({ ...addr, number: e.target.value })} /></Field>
              <Field label="Complemento" className="sm:col-span-3"><input className="field" autoComplete="address-line2" value={addr.complement} onChange={(e) => setAddr({ ...addr, complement: e.target.value })} /></Field>
              <Field label="Bairro" className="sm:col-span-3"><input className="field" value={addr.district} onChange={(e) => setAddr({ ...addr, district: e.target.value })} /></Field>
              <Field label="Cidade" className="sm:col-span-4"><input className="field" autoComplete="address-level2" value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} /></Field>
              <Field label="UF" className="sm:col-span-2"><select className="field" value={addr.state} onChange={(e) => setAddr({ ...addr, state: e.target.value })}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-6"><input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="accent-[#A8834A]" /> Salvar este endereço na minha conta</label>
            </div>
          )}
          {quote?.shipping && <p className="mt-4 text-sm">{quote.shipping.name}: {quote.shipping.priceCents === 0 ? "frete grátis" : formatBRL(quote.shipping.priceCents)}, entrega em {quote.shipping.daysMin} a {quote.shipping.daysMax} dias úteis após a aprovação do pagamento.</p>}
          {quote?.shippingError && <p className="mt-4 text-sm text-ouro-escuro">{quote.shippingError}</p>}
        </Section>

        <Section n="3" title="Pagamento">
          {!props.paymentsReady ? (
            <div className="border border-ouro/50 bg-linho p-5">
              <p>O pagamento on-line está em configuração. Fale conosco para concluir sua compra agora.</p>
              {props.whatsapp && <a href={props.whatsapp} target="_blank" rel="noopener noreferrer" className="btn-noir mt-4">Comprar pelo WhatsApp</a>}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pagamento">
                {pay?.pix_enabled !== false && (
                  <button type="button" role="radio" aria-checked={method === "pix"} onClick={() => setMethod("pix")} className={`border p-4 text-left ${method === "pix" ? "border-noir bg-noir text-white" : "border-noir/20"}`}>
                    <span className="block font-display text-xl">Pix</span>
                    <span className={`text-sm ${method === "pix" ? "text-areia" : "text-pedra"}`}>{pay?.pix_discount_percent ? `${pay.pix_discount_percent}% de desconto` : "aprovação imediata"}</span>
                  </button>
                )}
                {pay?.card_enabled !== false && (
                  <button type="button" role="radio" aria-checked={method === "credit_card"} onClick={() => setMethod("credit_card")} className={`border p-4 text-left ${method === "credit_card" ? "border-noir bg-noir text-white" : "border-noir/20"}`}>
                    <span className="block font-display text-xl">Cartão de crédito</span>
                    <span className={`text-sm ${method === "credit_card" ? "text-areia" : "text-pedra"}`}>até {options.at(-1)?.n ?? 1}x sem juros</span>
                  </button>
                )}
              </div>
              {method === "pix" && <p className="mt-4 text-sm text-pedra">Ao confirmar, mostramos o QR Code e o código copia e cola. O pedido é aprovado assim que o Pix for identificado.</p>}
              {method === "credit_card" && (
                <div className="mt-5 grid gap-4 sm:grid-cols-6">
                  <Field label={`Número do cartão${cardBrand(card.number) ? ` (${cardBrand(card.number)})` : ""}`} className="sm:col-span-6">
                    <input className="field" inputMode="numeric" autoComplete="cc-number" value={card.number} onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })} />
                  </Field>
                  <Field label="Nome impresso no cartão" className="sm:col-span-6"><input className="field uppercase" autoComplete="cc-name" value={card.holderName} onChange={(e) => setCard({ ...card, holderName: e.target.value })} /></Field>
                  <Field label="Validade (MM/AA)" className="sm:col-span-2"><input className="field" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" maxLength={5} value={card.exp}
                    onChange={(e) => setCard({ ...card, exp: e.target.value.replace(/\D/g, "").slice(0, 4).replace(/(\d{2})(\d)/, "$1/$2") })} /></Field>
                  <Field label="Código de segurança" className="sm:col-span-2"><input className="field" inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "") })} /></Field>
                  <Field label="Parcelas" className="sm:col-span-2">
                    <select className="field" value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
                      {options.map((o) => <option key={o.n} value={o.n}>{o.n}x de {formatBRL(o.valueCents)} sem juros</option>)}
                    </select>
                  </Field>
                  <p className="text-xs text-pedra sm:col-span-6">Os dados do cartão são enviados diretamente à Stone de forma criptografada e não ficam armazenados na loja.</p>
                </div>
              )}
            </>
          )}
        </Section>
      </div>

      <aside className="h-fit bg-linho p-7 lg:sticky lg:top-24">
        <h2 className="font-display text-2xl">Seu pedido</h2>
        <ul className="mt-5 space-y-3 text-sm">
          {quote?.lines.filter((l) => l.available).map((l) => (
            <li key={l.variantId} className="flex justify-between gap-4"><span>{l.quantity}× {l.name}{l.label ? ` — ${l.label}` : ""}</span><span className="preco">{formatBRL(l.totalCents ?? 0)}</span></li>
          ))}
        </ul>
        <dl className="preco mt-5 space-y-2 border-t border-noir/15 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-pedra">Subtotal</dt><dd>{formatBRL(quote?.subtotalCents ?? 0)}</dd></div>
          {!!quote?.discountCents && <div className="flex justify-between"><dt className="text-pedra">Cupom {quote.coupon?.code}</dt><dd>− {formatBRL(quote.discountCents)}</dd></div>}
          {pixDiscount > 0 && <div className="flex justify-between"><dt className="text-pedra">Desconto Pix</dt><dd>− {formatBRL(pixDiscount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-pedra">Frete</dt><dd>{quote?.shipping ? (quote.shipping.priceCents ? formatBRL(quote.shipping.priceCents) : "Grátis") : "—"}</dd></div>
          <div className="flex justify-between border-t border-noir/15 pt-3 text-lg"><dt>Total</dt><dd>{formatBRL(total)}</dd></div>
        </dl>
        <label className="mt-6 flex gap-3 text-sm">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1 accent-[#A8834A]" />
          <span>Li e aceito os <Link href="/termos-de-uso" target="_blank" className="link">termos de uso</Link>, a <Link href="/politica-de-privacidade" target="_blank" className="link">política de privacidade</Link> e a <Link href="/trocas-e-devolucoes" target="_blank" className="link">política de trocas</Link>.</span>
        </label>
        {error && <p role="alert" className="mt-4 border-l-2 border-ouro bg-white p-3 text-sm">{error}</p>}
        <button className="btn-noir mt-6 w-full" disabled={submitting || !props.paymentsReady || !quote?.shipping}>
          {submitting ? "Processando…" : method === "pix" ? "Gerar Pix" : `Pagar ${formatBRL(total)}`}
        </button>
        <p className="mt-3 text-center text-xs text-pedra">Os valores finais são confirmados pelo servidor no momento do pedido.</p>
      </aside>
    </form>
  );
}

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-6 flex items-baseline gap-3 border-b border-noir/15 pb-3 font-display text-2xl"><span className="text-ouro">{n}</span>{title}</h2>
      {children}
    </section>
  );
}
function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`block ${className}`}><span className="label">{label}</span>{children}</label>;
}
