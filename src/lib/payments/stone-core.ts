/**
 * Integração Stone — pagamentos online (API Core v5).
 * Este arquivo contém apenas funções puras (sem rede), testadas em tests/stone-core.test.ts.
 *
 * Em 2026 a Stone passou a oferecer o Pagar.me como sua solução de e-commerce
 * ("Pagar.me agora é Stone"); a API transacional online corresponde à Core v5.
 * O uso desta API fica BLOQUEADO até STONE_API_PRODUCT ser preenchido — confirme
 * antes com a Stone que é este o produto do seu credenciamento.
 */
import { onlyDigits, parsePhoneBR } from "../br";

export type PaymentStatus =
  | "pending" | "authorized" | "paid" | "failed" | "canceled"
  | "refunded" | "partially_refunded" | "chargedback";

export type OrderForPayment = {
  id: string;
  number: number;
  total_cents: number;
  shipping_cents: number;
  discount_cents: number;
  installments: number;
  customer: { name: string; email: string; cpf: string; phone: string };
  shipping_address: {
    recipient: string; cep: string; street: string; number: string;
    complement?: string | null; district: string; city: string; state: string;
  };
  items: { product_name: string; volume_ml: number | null; variant_label?: string | null; sku: string; unit_price_cents: number; quantity: number }[];
};

/**
 * Distribui o desconto proporcionalmente entre as linhas, em centavos inteiros,
 * garantindo que a soma final seja exatamente (subtotal - desconto).
 */
export function distributeDiscount(lineTotals: number[], discount: number): number[] {
  const subtotal = lineTotals.reduce((a, b) => a + b, 0);
  if (discount <= 0 || subtotal === 0) return [...lineTotals];
  const d = Math.min(discount, subtotal);
  const raw = lineTotals.map((t) => (t * d) / subtotal);
  const floors = raw.map(Math.floor);
  let remainder = d - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floors[i] += 1;
    remainder -= 1;
  }
  return lineTotals.map((t, i) => t - floors[i]);
}

/** Descritor da fatura: até 13 caracteres alfanuméricos. */
export function statementDescriptor(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  const s = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 13);
  return s || undefined;
}

function addressLine(a: OrderForPayment["shipping_address"]) {
  return `${a.number}, ${a.street}, ${a.district}`.slice(0, 256);
}

export type PaymentInput =
  | { method: "pix"; expiresInSeconds: number }
  | { method: "credit_card"; cardToken: string; installments: number; descriptor?: string };

/** Monta o corpo de POST /orders. */
export function buildOrderPayload(order: OrderForPayment, payment: PaymentInput) {
  const lineTotals = order.items.map((i) => i.unit_price_cents * i.quantity);
  const adjusted = distributeDiscount(lineTotals, order.discount_cents);
  const phone = parsePhoneBR(order.customer.phone);
  const addr = order.shipping_address;

  const items = order.items.map((i, idx) => ({
    code: i.sku,
    description: `${i.product_name}${i.variant_label ? ` ${i.variant_label}` : i.volume_ml ? ` ${i.volume_ml}ml` : ""}${i.quantity > 1 ? ` x${i.quantity}` : ""}`.slice(0, 256),
    amount: adjusted[idx],
    quantity: 1,
  })).filter((i) => i.amount > 0);

  const itemsSum = items.reduce((a, b) => a + b.amount, 0);
  if (itemsSum + order.shipping_cents !== order.total_cents) {
    throw new Error(`Inconsistência de valores no pedido ${order.number}: itens ${itemsSum} + frete ${order.shipping_cents} ≠ total ${order.total_cents}`);
  }

  const address = {
    line_1: addressLine(addr),
    line_2: addr.complement || undefined,
    zip_code: onlyDigits(addr.cep),
    city: addr.city,
    state: addr.state,
    country: "BR",
  };

  const base = {
    code: String(order.number),
    closed: true,
    items,
    customer: {
      name: order.customer.name.slice(0, 64),
      email: order.customer.email,
      type: "individual",
      document: onlyDigits(order.customer.cpf),
      document_type: "CPF",
      address,
      phones: phone ? { mobile_phone: { country_code: phone.country, area_code: phone.area, number: phone.number } } : undefined,
    },
    shipping: order.shipping_cents >= 0 ? {
      amount: order.shipping_cents,
      description: "Entrega",
      recipient_name: addr.recipient,
      address,
    } : undefined,
    metadata: { order_id: order.id, order_number: String(order.number) },
  };

  if (payment.method === "pix") {
    return {
      ...base,
      payments: [{
        payment_method: "pix",
        amount: order.total_cents,
        pix: {
          expires_in: payment.expiresInSeconds,
          additional_information: [{ name: "Pedido", value: String(order.number) }],
        },
      }],
    };
  }

  return {
    ...base,
    payments: [{
      payment_method: "credit_card",
      amount: order.total_cents,
      credit_card: {
        operation_type: "auth_and_capture",
        installments: payment.installments,
        statement_descriptor: payment.descriptor,
        card_token: payment.cardToken,
        card: { billing_address: address },
      },
    }],
  };
}

/** Status da cobrança (charge) → status interno do pagamento. */
export function mapChargeStatus(status: string | undefined | null): PaymentStatus {
  switch (status) {
    case "paid":
    case "overpaid":
      return "paid";
    case "underpaid":
      return "pending"; // exige análise manual: valor pago menor que o devido
    case "pending":
    case "processing":
    case "generated":
    case "waiting_payment":
      return "pending";
    case "authorized_pending_capture":
      return "authorized";
    case "failed":
    case "not_authorized":
    case "with_error":
      return "failed";
    case "canceled":
    case "voided":
      return "canceled";
    case "refunded":
      return "refunded";
    case "partial_canceled":
    case "partial_refunded":
      return "partially_refunded";
    case "chargedback":
      return "chargedback";
    default:
      return "pending";
  }
}

type AnyObj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export type ParsedCharge = {
  providerOrderId: string | null;
  providerChargeId: string | null;
  status: PaymentStatus;
  rawChargeStatus: string | null;
  amountCents: number | null;
  paidAmountCents: number | null;
  refundedCents: number;
  pixQrCode: string | null;
  pixQrCodeUrl: string | null;
  pixExpiresAt: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  acquirerMessage: string | null;
  acquirerReturnCode: string | null;
  failureReason: string | null;
  orderCode: string | null;
  metadataOrderId: string | null;
};

/** Extrai o que importa de uma resposta de pedido (order) ou cobrança (charge). */
export function parseProviderResponse(body: AnyObj): ParsedCharge {
  const isOrder = Array.isArray(body?.charges);
  const charge: AnyObj = isOrder ? body.charges[0] ?? {} : body ?? {};
  const tx: AnyObj = charge.last_transaction ?? {};
  const order: AnyObj = isOrder ? body : charge.order ?? {};
  const gatewayErrors: string[] = (tx.gateway_response?.errors ?? []).map((e: AnyObj) => e?.message).filter(Boolean);
  const status = mapChargeStatus(charge.status ?? (isOrder ? body.status : null));
  const refunded = typeof charge.canceled_amount === "number" ? charge.canceled_amount : 0;

  return {
    providerOrderId: order.id ?? null,
    providerChargeId: charge.id ?? null,
    status,
    rawChargeStatus: charge.status ?? null,
    amountCents: typeof charge.amount === "number" ? charge.amount : null,
    paidAmountCents: typeof charge.paid_amount === "number" ? charge.paid_amount : null,
    refundedCents: refunded,
    pixQrCode: tx.qr_code ?? null,
    pixQrCodeUrl: tx.qr_code_url ?? null,
    pixExpiresAt: tx.expires_at ?? null,
    cardBrand: tx.card?.brand ?? null,
    cardLast4: tx.card?.last_four_digits ?? null,
    acquirerMessage: tx.acquirer_message ?? null,
    acquirerReturnCode: tx.acquirer_return_code ?? null,
    failureReason: status === "failed" ? (gatewayErrors.join("; ") || tx.acquirer_message || "Pagamento não autorizado") : null,
    orderCode: order.code ?? charge.code ?? null,
    metadataOrderId: order.metadata?.order_id ?? charge.metadata?.order_id ?? null,
  };
}

/** Garante que chaves de teste e produção não sejam misturadas. */
export function assertKeyMatchesEnv(env: string, secretKey: string, publicKey?: string) {
  const test = env !== "production";
  if (test && !secretKey.startsWith("sk_test_")) throw new Error("STONE_ENV=sandbox exige chave secreta de teste (sk_test_...)");
  if (!test && secretKey.startsWith("sk_test_")) throw new Error("STONE_ENV=production não aceita chave de teste");
  if (publicKey) {
    if (test && !publicKey.startsWith("pk_test_")) throw new Error("Chave pública não é de teste");
    if (!test && publicKey.startsWith("pk_test_")) throw new Error("Chave pública de teste em produção");
  }
}

/** Mensagem amigável para recusas, sem expor detalhes internos. */
export function friendlyDecline(parsed: Pick<ParsedCharge, "status" | "acquirerReturnCode">): string {
  if (parsed.status !== "failed") return "";
  return "O pagamento não foi aprovado pelo emissor do cartão. Confira os dados, tente outro cartão ou pague com Pix.";
}
