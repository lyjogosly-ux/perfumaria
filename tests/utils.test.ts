import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBRL, installmentOptions, parseBRLToCents, discountPercent } from "../src/lib/money";
import { isValidCPF, isValidCNPJ, parsePhoneBR, formatCEP } from "../src/lib/br";
import { toCSV } from "../src/lib/csv";
import { verifyBasicAuth, verifyHmacSignature } from "../src/lib/payments/webhook-auth";
import { friendlyOrderError } from "../src/lib/order-errors";
import { slugify } from "../src/lib/slug";
import { createHmac } from "node:crypto";

test("moeda", () => {
  assert.equal(formatBRL(12990), "R$ 129,90");
  assert.equal(parseBRLToCents("1.299,90"), 129990);
  assert.equal(parseBRLToCents("1299.9"), 129990);
  assert.equal(parseBRLToCents("abc"), null);
  assert.equal(discountPercent(10000, 8000), 20);
});

test("parcelas respeitam valor mínimo", () => {
  const opts = installmentOptions(30000, 6, 5000);
  assert.equal(opts.length, 6);
  assert.equal(installmentOptions(12000, 6, 5000).length, 2);
});

test("documentos e CEP", () => {
  assert.ok(isValidCPF("529.982.247-25"));
  assert.ok(!isValidCPF("111.111.111-11"));
  assert.ok(isValidCNPJ("62.381.796/0001-27"));
  assert.ok(!isValidCNPJ("62.381.796/0001-28"));
  assert.deepEqual(parsePhoneBR("+55 (21) 99999-0000"), { country: "55", area: "21", number: "999990000" });
  assert.equal(parsePhoneBR("123"), null);
  assert.equal(formatCEP("01310100"), "01310-100");
});

test("CSV protege contra injeção de fórmula", () => {
  const csv = toCSV([{ a: "=HYPERLINK(1)", b: 'diz "oi"; tchau' }]);
  assert.ok(csv.includes("'=HYPERLINK(1)"));
  assert.ok(csv.includes('"diz ""oi""; tchau"'));
  assert.ok(csv.startsWith("﻿"));
});

test("autenticação do webhook", () => {
  const h = "Basic " + Buffer.from("loja:segredo").toString("base64");
  assert.ok(verifyBasicAuth(h, "loja", "segredo"));
  assert.ok(!verifyBasicAuth(h, "loja", "outra"));
  assert.ok(!verifyBasicAuth(null, "loja", "segredo"));
  assert.ok(!verifyBasicAuth(h, "", ""));
  const body = '{"id":"hook_1"}';
  const sig = createHmac("sha1", "sk_test_x").update(body).digest("hex");
  assert.equal(verifyHmacSignature(body, `sha1=${sig}`, "sk_test_x"), true);
  assert.equal(verifyHmacSignature(body, `sha1=${sig}`, "sk_test_y"), false);
  assert.equal(verifyHmacSignature(body, null, "sk_test_x"), null);
});

test("mensagens de erro do pedido", () => {
  assert.equal(friendlyOrderError("CUPOM:Este cupom expirou."), "Este cupom expirou.");
  assert.match(friendlyOrderError("ESTOQUE_INSUFICIENTE:ABC"), /estoque/);
  assert.equal(slugify("Âmbar Noturno Eau de Parfum"), "ambar-noturno-eau-de-parfum");
});
