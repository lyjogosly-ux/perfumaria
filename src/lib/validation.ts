import { z } from "zod";
import { isValidCEP, isValidCPF, onlyDigits, parsePhoneBR, UFS } from "./br";

export const uuid = z.string().uuid();

export const cartItemsSchema = z.array(z.object({
  variantId: uuid,
  quantity: z.number().int().min(1).max(10),
})).min(1).max(30);

export const addressSchema = z.object({
  recipient: z.string().trim().min(3, "Informe o nome de quem recebe").max(80),
  cep: z.string().refine(isValidCEP, "CEP inválido").transform(onlyDigits),
  street: z.string().trim().min(2, "Informe a rua").max(120),
  number: z.string().trim().min(1, "Informe o número").max(10),
  complement: z.string().trim().max(60).optional().nullable(),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  state: z.enum(UFS, { message: "UF inválida" }),
});

export const customerSchema = z.object({
  name: z.string().trim().min(5, "Informe nome e sobrenome").max(80).refine((v) => v.includes(" "), "Informe nome e sobrenome"),
  cpf: z.string().refine(isValidCPF, "CPF inválido").transform(onlyDigits),
  phone: z.string().refine((v) => parsePhoneBR(v) !== null, "Telefone inválido").transform(onlyDigits),
});

export const checkoutSchema = z.object({
  idempotencyKey: uuid,
  items: cartItemsSchema,
  customer: customerSchema,
  address: addressSchema,
  saveAddress: z.boolean().optional(),
  coupon: z.string().trim().max(40).optional().nullable(),
  paymentMethod: z.enum(["pix", "credit_card"]),
  installments: z.number().int().min(1).max(12).default(1),
  cardToken: z.string().regex(/^token_[A-Za-z0-9]+$/, "Token de cartão inválido").optional(),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "É preciso aceitar os termos" }) }),
}).refine((d) => d.paymentMethod !== "credit_card" || !!d.cardToken, { message: "Dados do cartão ausentes", path: ["cardToken"] });

export const quoteSchema = z.object({
  items: cartItemsSchema,
  cep: z.string().optional().nullable(),
  coupon: z.string().trim().max(40).optional().nullable(),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email("E-mail inválido").max(120),
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10, "Escreva pelo menos 10 caracteres").max(3000),
  website: z.string().max(0).optional(), // honeypot anti-spam
});

export function firstError(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Dados inválidos";
}
