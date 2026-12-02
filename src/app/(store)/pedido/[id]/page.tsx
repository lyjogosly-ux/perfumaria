import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/money";
import { formatCEP } from "@/lib/br";
import { ORDER_STATUS_LABEL, ORDER_STEPS } from "@/lib/status";
import { PixPanel } from "@/components/store/pix-panel";
import { RetryPayment } from "@/components/store/retry-payment";
import { getPublicSettings, whatsappLink } from "@/lib/settings";

export const metadata = { title: "Pedido", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ falha?: string }> }) {
  const { id } = await params;
  const { falha } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=/pedido/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data: order } = await supabase.from("orders")
    .select("*, order_items(*), order_status_history(status, note, created_at), payments(id, method, status, pix_qr_code, pix_qr_code_url, pix_expires_at, card_brand, card_last4, created_at)")
    .eq("id", id).maybeSingle();
  if (!order) notFound();
  const settings = await getPublicSettings();

  const payments = [...(order.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pixOpen = payments.find((p) => p.method === "pix" && p.status === "pending" && p.pix_qr_code && p.pix_expires_at && new Date(p.pix_expires_at) > new Date());
  const lastCard = payments.find((p) => p.method === "credit_card");
  const awaiting = order.status === "pending_payment" || order.status === "payment_failed";
  const stepIndex = ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
  const a = order.shipping_address;

  return (
    <div className="container-x py-12">
      <p className="text-pedra">Pedido nº {order.number}</p>
      <h1 className="text-d-2">{order.status === "paid" ? "Pagamento aprovado" : ORDER_STATUS_LABEL[order.status]}</h1>

      {stepIndex >= 0 && (
        <ol className="mt-10 grid grid-cols-5 gap-2 text-xs sm:text-sm" aria-label="Andamento do pedido">
          {ORDER_STEPS.map((s, i) => (
            <li key={s} className={i <= stepIndex ? "text-noir" : "text-pedra/60"} aria-current={i === stepIndex ? "step" : undefined}>
              <span className={`mb-2 block h-[3px] ${i <= stepIndex ? "bg-ouro" : "bg-noir/10"}`} />{ORDER_STATUS_LABEL[s]}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div className="space-y-10">
          {awaiting && order.payment_method === "pix" && (
            pixOpen
              ? <PixPanel orderId={order.id} qrCode={pixOpen.pix_qr_code!} qrCodeUrl={pixOpen.pix_qr_code_url} expiresAt={pixOpen.pix_expires_at!} totalCents={order.total_cents} />
              : <RetryPayment orderId={order.id} method="pix" message={falha ?? "O QR Code expirou ou não foi gerado. Gere um novo para pagar."} />
          )}
          {awaiting && order.payment_method === "credit_card" && (
            <RetryPayment orderId={order.id} method="credit_card" message={falha ?? (lastCard?.status === "failed" ? "O pagamento não foi aprovado. Tente outro cartão." : "Aguardando confirmação do pagamento.")}
              publicKey={process.env.NEXT_PUBLIC_STONE_PUBLIC_KEY ?? ""} tokenizeUrl={process.env.NEXT_PUBLIC_STONE_TOKENIZE_URL ?? "https://api.pagar.me/core/v5/tokens"}
              showForm={lastCard?.status !== "pending"} />
          )}
          {order.status === "paid" && <p className="max-w-prose text-lg">Recebemos seu pagamento. Você receberá o código de rastreio assim que o pedido for enviado.</p>}
          {order.tracking_code && (
            <div className="border border-noir/15 p-6">
              <p className="text-sm text-pedra">Código de rastreio{order.carrier ? ` (${order.carrier})` : ""}</p>
              <p className="mt-1 font-display text-2xl">{order.tracking_code}</p>
            </div>
          )}

          <section>
            <h2 className="font-display text-2xl">Itens</h2>
            <ul className="mt-4 divide-y divide-noir/10 border-y border-noir/10">
              {order.order_items.map((i: { id: string; quantity: number; product_name: string; brand_name: string | null; variant_label: string | null; total_cents: number }) => (
                <li key={i.id} className="flex justify-between gap-4 py-4"><span>{i.quantity}× {i.product_name}{i.brand_name ? ` — ${i.brand_name}` : ""}{i.variant_label ? `, ${i.variant_label}` : ""}</span><span className="preco">{formatBRL(i.total_cents)}</span></li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl">Histórico</h2>
            <ol className="mt-4 space-y-2 text-sm">
              {[...order.order_status_history].sort((x, y) => x.created_at.localeCompare(y.created_at)).map((h, idx) => (
                <li key={idx} className="flex gap-4"><time className="preco w-36 shrink-0 text-pedra">{new Date(h.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</time><span>{ORDER_STATUS_LABEL[h.status]}</span></li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="h-fit space-y-6 bg-linho p-7">
          <dl className="preco space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-pedra">Subtotal</dt><dd>{formatBRL(order.subtotal_cents)}</dd></div>
            {order.discount_cents > 0 && <div className="flex justify-between"><dt className="text-pedra">Descontos</dt><dd>− {formatBRL(order.discount_cents)}</dd></div>}
            <div className="flex justify-between"><dt className="text-pedra">Frete</dt><dd>{order.shipping_cents ? formatBRL(order.shipping_cents) : "Grátis"}</dd></div>
            <div className="flex justify-between border-t border-noir/15 pt-3 text-lg"><dt>Total</dt><dd>{formatBRL(order.total_cents)}</dd></div>
            <p className="text-pedra">{order.payment_method === "pix" ? "Pix" : `Cartão de crédito em ${order.installments}x`}{lastCard?.card_last4 ? ` — final ${lastCard.card_last4}` : ""}</p>
          </dl>
          <div className="border-t border-noir/15 pt-5 text-sm">
            <p className="text-pedra">Entrega para</p>
            <p className="mt-1">{a.recipient}<br />{a.street}, {a.number}{a.complement ? `, ${a.complement}` : ""}<br />{a.district}, {a.city}/{a.state}<br />CEP {formatCEP(a.cep)}</p>
            {order.shipping_name && <p className="mt-2 text-pedra">{order.shipping_name}</p>}
          </div>
          {whatsappLink(settings.whatsapp) && (
            <a className="btn-linha w-full" target="_blank" rel="noopener noreferrer" href={whatsappLink(settings.whatsapp, `Olá! Tenho uma dúvida sobre o pedido nº ${order.number}.`)!}>Falar sobre este pedido</a>
          )}
          <Link href="/conta/pedidos" className="link block text-center text-sm">Ver todos os pedidos</Link>
        </aside>
      </div>
    </div>
  );
}
