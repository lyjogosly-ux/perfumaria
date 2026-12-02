/**
 * Textos padrão das páginas institucionais. Podem ser substituídos pelo painel
 * (/admin/conteudo), que grava em settings com a chave "page:<slug>".
 * Marcadores {{...}} são preenchidos com os dados da empresa configurados no painel.
 * IMPORTANTE: revise com seu contador/advogado antes de publicar.
 */
export const PAGE_SLUGS = ["sobre", "politica-de-privacidade", "termos-de-uso", "trocas-e-devolucoes", "entrega", "perguntas-frequentes"] as const;
export type PageSlug = (typeof PAGE_SLUGS)[number];

export const DEFAULT_PAGES: Record<PageSlug, { title: string; body: string }> = {
  sobre: {
    title: "Sobre nós",
    body: `## Quem somos
A {{loja}} é uma loja dedicada à comercialização de perfumes, acessórios para celulares e produtos importados.

Nossa proposta é reunir sofisticação, tecnologia e praticidade em um único lugar, oferecendo uma experiência de compra conveniente, com atendimento próximo ao cliente e compromisso com a qualidade dos produtos.

Trabalhamos com perfumaria masculina, feminina e unissex, além de acessórios para iPhone, Samsung e diversos dispositivos eletrônicos.

Nosso objetivo é proporcionar uma experiência de compra segura, transparente e satisfatória.

## Dados da empresa
{{razao_social}}
CNPJ {{cnpj}}
{{endereco}}`,
  },
  "politica-de-privacidade": {
    title: "Política de privacidade",
    body: `Esta política explica como {{razao_social_ou_loja}} (CNPJ {{cnpj}}) trata seus dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).

## Quais dados coletamos
Nome, e-mail, telefone, CPF, endereços de entrega e histórico de pedidos. Não armazenamos o número completo nem o código de segurança do seu cartão: esses dados são enviados diretamente à Stone, nossa processadora de pagamentos.

## Para que usamos
Para processar e entregar pedidos, emitir documentos fiscais, prevenir fraudes, prestar atendimento e, somente se você autorizar, enviar novidades e ofertas.

## Com quem compartilhamos
Com a Stone (processamento de pagamentos), transportadoras (entrega), provedores de hospedagem e banco de dados, e autoridades quando exigido por lei. Não vendemos seus dados.

## Por quanto tempo guardamos
Enquanto sua conta estiver ativa e, após a exclusão, pelo prazo exigido pela legislação fiscal e de defesa do consumidor.

## Seus direitos
Você pode acessar, corrigir, baixar e pedir a exclusão dos seus dados, e revogar o consentimento de marketing a qualquer momento, na área Minha conta ou pelo e-mail {{email}}.

## Cookies
Usamos apenas cookies necessários para login e funcionamento do carrinho.`,
  },
  "termos-de-uso": {
    title: "Termos de uso",
    body: `Ao usar este site e fazer pedidos, você concorda com estes termos.

## Pedidos e preços
Os preços e a disponibilidade são confirmados no momento da finalização. O pedido é aprovado após a confirmação do pagamento. Em caso de erro evidente de preço ou de estoque, entraremos em contato e você poderá cancelar com reembolso integral.

## Pagamento
Aceitamos Pix e cartão de crédito, processados pela Stone. Pedidos com Pix não pago no prazo são cancelados automaticamente.

## Conta
Você é responsável por manter sua senha em sigilo. Podemos suspender contas usadas para fraude.

## Responsável
{{razao_social_ou_loja}} — CNPJ {{cnpj}} — {{endereco}}`,
  },
  "trocas-e-devolucoes": {
    title: "Trocas e devoluções",
    body: `## Direito de arrependimento
Você pode desistir da compra em até 7 dias corridos a partir do recebimento, conforme o artigo 49 do Código de Defesa do Consumidor. Devolvemos o valor integral pago, incluindo o frete, pelo mesmo meio de pagamento.

## Produto com defeito ou divergente
Se o produto chegar com defeito, avariado ou diferente do pedido, avise em até 30 dias do recebimento (art. 26, I do CDC). Faremos a troca ou o reembolso.

## Como solicitar
Entre em contato informando o número do pedido pelo WhatsApp ou pelo e-mail {{email}}. Enviaremos as instruções de devolução.

## Estorno
Pix: devolução na mesma conta de origem. Cartão de crédito: o estorno é solicitado à Stone e aparece na fatura conforme o prazo do emissor do cartão.`,
  },
  entrega: {
    title: "Entrega",
    body: `Entregamos para os CEPs atendidos pela nossa tabela de frete. Informe seu CEP na página do produto ou na sacola para ver valor e prazo.

O prazo de entrega começa a contar após a aprovação do pagamento. Assim que o pedido for enviado, o código de rastreio aparece em Minha conta, na página do pedido.

Se ninguém puder receber, a transportadora pode fazer novas tentativas ou deixar o pedido em um ponto de retirada. Endereços incompletos podem atrasar a entrega.`,
  },
  "perguntas-frequentes": {
    title: "Perguntas frequentes",
    body: `## Quais formas de pagamento são aceitas?
Pix e cartão de crédito, com parcelamento conforme indicado na finalização da compra.

## Quando meu pedido é aprovado?
Pix: assim que o pagamento é identificado, normalmente em poucos segundos. Cartão: após a autorização do emissor.

## Como acompanho meu pedido?
Em Minha conta, na seção Pedidos. O código de rastreio aparece quando o pedido é enviado.

## O que são notas de saída, coração e fundo?
São as fases da fragrância na pele. As de saída aparecem primeiro e evaporam rápido; as de coração formam a personalidade do perfume; as de fundo permanecem por mais tempo.

## O que significam EDP, EDT e Parfum?
Indicam a concentração de essência: Eau de Toilette (EDT) é mais leve, Eau de Parfum (EDP) é intermediária e Parfum/Extrait tem a maior concentração.

## Posso trocar ou devolver?
Sim. Veja a página Trocas e devoluções.`,
  },
};

export type CompanyVars = { loja: string; razao_social: string | null; cnpj: string; endereco: string | null; email: string | null };

export function fillPage(body: string, v: CompanyVars): string {
  return body
    .replaceAll("{{loja}}", v.loja)
    .replaceAll("{{razao_social_ou_loja}}", v.razao_social ?? v.loja)
    .replaceAll("{{razao_social}}", v.razao_social ?? "")
    .replaceAll("{{cnpj}}", v.cnpj)
    .replaceAll("{{endereco}}", v.endereco ?? "")
    .replaceAll("{{email}}", v.email ?? "informado na página de contato")
    .replace(/\n{3,}/g, "\n\n");
}

/** Converte o texto simples em blocos (sem HTML: imune a XSS). */
export function toBlocks(body: string): { type: "h2" | "p"; text: string }[] {
  return body.split(/\n{2,}|\n(?=## )/).map((b) => b.trim()).filter(Boolean).flatMap((b) => {
    if (b.startsWith("## ")) {
      const [head, ...rest] = b.split("\n");
      return [{ type: "h2" as const, text: head.slice(3) }, ...(rest.length ? [{ type: "p" as const, text: rest.join("\n") }] : [])];
    }
    return [{ type: "p" as const, text: b }];
  });
}
