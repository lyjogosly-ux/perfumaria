/** Traduz erros de negócio levantados pelo banco (create_order etc.) para mensagens ao cliente. */
export function friendlyOrderError(message: string | undefined | null): string {
  const m = message ?? "";
  if (m.startsWith("CUPOM:")) return m.slice(6);
  if (m.startsWith("ESTOQUE_INSUFICIENTE")) return "Um dos itens não tem mais a quantidade escolhida em estoque. Revise o carrinho.";
  if (m.startsWith("PRODUTO_INDISPONIVEL") || m.startsWith("PRODUTO_INEXISTENTE")) return "Um dos itens não está mais disponível. Revise o carrinho.";
  const map: Record<string, string> = {
    CARRINHO_VAZIO: "Seu carrinho está vazio.",
    CARRINHO_GRANDE: "O carrinho tem itens demais para um único pedido.",
    QUANTIDADE_INVALIDA: "A quantidade máxima por item é 10 unidades.",
    CEP_INVALIDO: "Informe um CEP válido.",
    SEM_FRETE: "Ainda não entregamos neste CEP. Fale conosco pelo WhatsApp.",
    METODO_INDISPONIVEL: "Esta forma de pagamento está indisponível no momento.",
    PARCELAS_INVALIDAS: "Número de parcelas indisponível para este valor.",
  };
  return map[m] ?? "Não foi possível concluir o pedido. Tente novamente em instantes.";
}
