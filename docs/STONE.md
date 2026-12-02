# Integração Stone — configuração

## 1. Confirme primeiro o produto do seu credenciamento

Você pediu para não trocar a Stone por outro gateway sem confirmação. Por isso o checkout fica **desligado** até a variável `STONE_API_PRODUCT` ser preenchida.

O que foi apurado durante o desenvolvimento:

- Em julho de 2026 a Stone anunciou que o **Pagar.me passou a ser a solução de pagamentos online da própria Stone** ("Pagar.me agora é Stone"). A API transacional de e-commerce correspondente é a **Core API v5** (`https://api.pagar.me/core/v5`), autenticada com a chave secreta da conta.
- A Stone também tem APIs com outros fins (maquininhas/Stone Connect, conta digital/OpenBank), que **não** servem para checkout de site.

Este código implementa a API de pagamentos online Core v5 (valor `stone-online-core-v5`). Antes de preencher a variável, pergunte ao seu gerente ou ao suporte Stone:

1. "Meu credenciamento de e-commerce (CNPJ 62.381.796/0001-27) usa a API de pagamentos online Core v5? Qual é o endereço do painel onde obtenho as chaves?"
2. "Pix e cartão de crédito parcelado estão habilitados? Qual o número máximo de parcelas e quem paga os juros?"
3. "Os webhooks podem usar autenticação Basic? Vocês enviam assinatura HMAC (cabeçalho `x-hub-signature`)?"
4. "Nas vendas com cartão on-line, a Stone atua como **credenciadora** com os recebíveis registrados no meu CNPJ nas registradoras? Posso dar opt-in para antecipação com outra instituição (BTG Pactual)?"

Se a resposta for outra API, **não preencha** `STONE_API_PRODUCT`: o adaptador fica isolado em `src/lib/payments/` (`stone-core.ts` e `stone-client.ts`), e só ele precisa ser ajustado.

### Recebíveis e antecipação pelo BTG

O registro de recebíveis de cartão é feito pela credenciadora nas registradoras (CERC, CIP/Núclea, TAG ou B3), conforme a regulação do Banco Central. Isso **não é controlado pelo código do site**: depende do seu contrato com a Stone. Para usar antecipação pelo BTG, a pergunta 4 acima precisa ser respondida com "sim" e você precisa autorizar o BTG (opt-in) a consultar sua agenda na registradora. Pix não gera recebíveis de cartão.

## 2. Credenciais

No painel de e-commerce da Stone, obtenha:

| Chave | Ambiente de testes | Produção | Variável |
|---|---|---|---|
| Secreta | `sk_test_...` | `sk_...` | `STONE_SECRET_KEY` (somente servidor) |
| Pública | `pk_test_...` | `pk_...` | `NEXT_PUBLIC_STONE_PUBLIC_KEY` |

O sistema recusa misturar ambientes: com `STONE_ENV=sandbox` só aceita chaves de teste, e com `production` recusa chaves de teste.

No painel Stone, cadastre o domínio da loja como permitido para a chave pública (necessário para a tokenização do cartão no navegador).

## 3. Webhook

1. Defina um usuário e uma senha longa e aleatória (`openssl rand -hex 24`).
2. Cadastre em `STONE_WEBHOOK_USER` e `STONE_WEBHOOK_PASSWORD` na Vercel.
3. No painel Stone, crie o webhook:
   - URL: `https://SEU-DOMINIO/api/webhooks/stone`
   - Autenticação: Basic, com o usuário e a senha acima
   - Eventos (marque os que existirem no seu painel): `order.paid`, `order.payment_failed`, `order.canceled`, `charge.paid`, `charge.payment_failed`, `charge.refunded`, `charge.partial_canceled`, `charge.chargedback`, `charge.underpaid`, `charge.overpaid`
4. Se a Stone confirmar o envio de assinatura HMAC, defina `STONE_WEBHOOK_VERIFY_SIGNATURE=true`.

Mesmo com o webhook autenticado, o sistema reconsulta a cobrança na API da Stone antes de aprovar qualquer pedido.

## 4. Variáveis

```
STONE_API_PRODUCT=stone-online-core-v5   # somente após a confirmação
STONE_ENV=sandbox                        # production na virada
STONE_API_BASE_URL=https://api.pagar.me/core/v5
STONE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STONE_PUBLIC_KEY=pk_test_...
NEXT_PUBLIC_STONE_TOKENIZE_URL=https://api.pagar.me/core/v5/tokens
STONE_WEBHOOK_USER=...
STONE_WEBHOOK_PASSWORD=...
STONE_WEBHOOK_VERIFY_SIGNATURE=false
```

Após alterar variáveis na Vercel, faça um novo deploy.

## 5. Testes antes de produção (sandbox)

Use os cartões e cenários de teste publicados na documentação oficial da Stone para o ambiente sandbox.

- [ ] Pix: gerar QR, pagar pelo simulador do sandbox, ver o pedido mudar para "Pagamento aprovado" sozinho.
- [ ] Pix expirado: não pagar e confirmar que o pedido é cancelado e o estoque volta (cron).
- [ ] Cartão aprovado à vista e parcelado (confira as parcelas no painel Stone).
- [ ] Cartão recusado: mensagem amigável, pedido continua aguardando pagamento, nova tentativa com outro cartão funciona.
- [ ] Clique duplo em "Pagar": só um pedido e uma cobrança.
- [ ] Estorno total e parcial pelo painel (`/admin/pedidos/[id]`) e conferência no painel Stone.
- [ ] Webhook com senha errada retorna 401 (visível em Vercel → Logs).
- [ ] Desligar o webhook, pagar um Pix e confirmar que a conciliação horária aprova o pedido.

## 6. Virada para produção

1. Troque `STONE_ENV=production` e as duas chaves pelas de produção.
2. Cadastre o webhook de produção (o de testes é separado).
3. Faça uma compra real de valor baixo com Pix e outra com cartão; estorne as duas pelo painel.
4. O aviso "Ambiente de testes da Stone ativo" some do painel quando a produção está ligada.
