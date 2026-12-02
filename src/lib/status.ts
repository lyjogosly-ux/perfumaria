export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Aguardando pagamento",
  paid: "Pagamento aprovado",
  processing: "Em separação",
  shipped: "Enviado",
  delivered: "Entregue",
  canceled: "Cancelado",
  refunded: "Estornado",
  payment_failed: "Pagamento recusado",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  authorized: "Autorizado",
  paid: "Pago",
  failed: "Recusado",
  canceled: "Cancelado",
  refunded: "Estornado",
  partially_refunded: "Estornado parcialmente",
  chargedback: "Chargeback",
};

export const GENDER_LABEL: Record<string, string> = { masculino: "Masculino", feminino: "Feminino", unissex: "Unissex" };
export const ORIGIN_LABEL: Record<string, string> = { importado: "Importado", arabe: "Árabe", nacional: "Nacional" };

/** Etapas exibidas na linha do tempo do pedido para o cliente. */
export const ORDER_STEPS = ["pending_payment", "paid", "processing", "shipped", "delivered"] as const;
