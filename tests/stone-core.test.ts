import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assertKeyMatchesEnv, buildOrderPayload, distributeDiscount, mapChargeStatus,
  parseProviderResponse, statementDescriptor, type OrderForPayment,
} from "../src/lib/payments/stone-core";

const order: OrderForPayment = {
  id: "8f0e2d4a-0000-4000-8000-000000000001", number: 10001,
  total_cents: 83500, shipping_cents: 2500, discount_cents: 9000, installments: 3,
  customer: { name: "Maria Souza", email: "maria@example.com", cpf: "529.982.247-25", phone: "(11) 98765-4321" },
  shipping_address: { recipient: "Maria Souza", cep: "01310-100", street: "Av. Paulista", number: "1000", district: "Bela Vista", city: "São Paulo", state: "SP" },
  items: [{ product_name: "Perfume A", volume_ml: 100, sku: "A-100", unit_price_cents: 45000, quantity: 2 }],
};

test("desconto distribuído soma exatamente", () => {
  const out = distributeDiscount([1000, 2000, 3333], 1001);
  assert.equal(out.reduce((a, b) => a + b, 0), 6333 - 1001);
  assert.ok(out.every((v) => Number.isInteger(v) && v >= 0));
  assert.deepEqual(distributeDiscount([500], 0), [500]);
  assert.deepEqual(distributeDiscount([500], 900), [0]);
});

test("payload Pix: valores, cliente e expiração", () => {
  const p = buildOrderPayload(order, { method: "pix", expiresInSeconds: 1800 }) as any;
  assert.equal(p.code, "10001");
  assert.equal(p.payments[0].payment_method, "pix");
  assert.equal(p.payments[0].amount, 83500);
  assert.equal(p.payments[0].pix.expires_in, 1800);
  assert.equal(p.items.reduce((a: number, i: any) => a + i.amount * i.quantity, 0) + p.shipping.amount, 83500);
  assert.equal(p.customer.document, "52998224725");
  assert.deepEqual(p.customer.phones.mobile_phone, { country_code: "55", area_code: "11", number: "987654321" });
  assert.equal(p.metadata.order_id, order.id);
});

test("payload cartão usa token e nunca dados do cartão", () => {
  const p = buildOrderPayload(order, { method: "credit_card", cardToken: "token_abc123", installments: 3, descriptor: "MINHALOJA" }) as any;
  const cc = p.payments[0].credit_card;
  assert.equal(cc.card_token, "token_abc123");
  assert.equal(cc.installments, 3);
  assert.equal(cc.card.number, undefined);
  assert.equal(cc.card.cvv, undefined);
  assert.equal(cc.card.billing_address.zip_code, "01310100");
});

test("payload recusa valores inconsistentes", () => {
  assert.throws(() => buildOrderPayload({ ...order, total_cents: 1 }, { method: "pix", expiresInSeconds: 60 }));
});

test("mapeamento de status", () => {
  assert.equal(mapChargeStatus("paid"), "paid");
  assert.equal(mapChargeStatus("overpaid"), "paid");
  assert.equal(mapChargeStatus("underpaid"), "pending");
  assert.equal(mapChargeStatus("failed"), "failed");
  assert.equal(mapChargeStatus("canceled"), "canceled");
  assert.equal(mapChargeStatus("chargedback"), "chargedback");
  assert.equal(mapChargeStatus(undefined), "pending");
});

test("parse de resposta de pedido Pix", () => {
  const r = parseProviderResponse({
    id: "or_1", code: "10001", status: "pending", metadata: { order_id: order.id },
    charges: [{ id: "ch_1", status: "pending", amount: 83500, last_transaction: { qr_code: "000201...", qr_code_url: "https://x/qr.png", expires_at: "2026-12-02T20:00:00Z" } }],
  });
  assert.equal(r.providerOrderId, "or_1");
  assert.equal(r.providerChargeId, "ch_1");
  assert.equal(r.pixQrCode, "000201...");
  assert.equal(r.metadataOrderId, order.id);
});

test("parse de recusa de cartão", () => {
  const r = parseProviderResponse({
    id: "ch_2", status: "failed", order: { id: "or_2" },
    last_transaction: { acquirer_message: "Transação não autorizada", acquirer_return_code: "05", card: { brand: "Visa", last_four_digits: "1111" } },
  });
  assert.equal(r.status, "failed");
  assert.equal(r.providerOrderId, "or_2");
  assert.equal(r.cardLast4, "1111");
  assert.match(r.failureReason!, /não autorizada/);
});

test("descritor de fatura e chaves por ambiente", () => {
  assert.equal(statementDescriptor("Perfumaria São João Ltda"), "Perfumaria Sa");
  assert.doesNotThrow(() => assertKeyMatchesEnv("sandbox", "sk_test_x", "pk_test_y"));
  assert.throws(() => assertKeyMatchesEnv("sandbox", "sk_live", "pk_test_y"));
  assert.throws(() => assertKeyMatchesEnv("production", "sk_test_x"));
});
