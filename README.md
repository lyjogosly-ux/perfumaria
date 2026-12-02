# Perfumaria — e-commerce de perfumes (Next.js + Supabase + Stone)

Loja virtual completa para venda de perfumes importados, árabes e nacionais, com painel administrativo em `/admin`, pagamentos via Stone (Pix e cartão de crédito) e banco de dados Supabase com Row Level Security.

- Empresa: CNPJ **62.381.796/0001-27** (exibido no rodapé). Razão social, endereço e demais dados cadastrais **não foram preenchidos**: não foi possível confirmá-los em fonte pública durante o desenvolvimento. Preencha em `/admin/configuracoes` → **Consultar CNPJ** (busca os dados públicos da Receita Federal) e revise antes de salvar.
- Idioma pt-BR, moeda BRL (valores sempre em centavos no banco).

---

## 1. O que está pronto e o que depende de você

| Área | Situação |
|---|---|
| Loja: home, catálogo, filtros (gênero, origem, marca, família olfativa, volume, preço, estoque, promoção), busca com tolerância a erros e acentos, página do produto com pirâmide olfativa, carrinho, favoritos, cupons, frete por CEP, checkout, conta, histórico e acompanhamento de pedidos, recuperação de senha, WhatsApp, páginas institucionais | Pronto |
| Painel `/admin`: dashboard financeiro, pedidos, pagamentos, estornos, clientes, produtos (várias fotos), marcas/categorias/famílias, estoque com histórico, cupons, banners, páginas institucionais, frete, empresa, WhatsApp, regras de pagamento, usuários e permissões, auditoria, relatórios CSV, mensagens e LGPD | Pronto |
| Banco: migrations, RLS, funções transacionais (pedido, estoque, cupom, frete), auditoria, storage | Pronto e testado (41 testes SQL) |
| Segurança: MFA obrigatório no painel, RLS, preços calculados no servidor, idempotência, rate limit, CSP, webhook autenticado, chaves só no servidor | Pronto |
| **Pagamentos Stone** | Código pronto, **bloqueado** até você confirmar o produto Stone e cadastrar as credenciais (ver `docs/STONE.md`) |
| **Fotos e catálogo** | Você cadastra no painel. Sem foto, a loja mostra um frasco desenhado (nunca imagens de terceiros) |
| **Tabela de frete** | Você cadastra em `/admin/frete`. Sem nenhuma faixa, o checkout não finaliza |
| **Textos legais** | Modelos em `/admin/conteudo`. Revise com contador/advogado |
| Emissão de nota fiscal | **Não incluída** (depende do seu emissor/ERP) |

---

## 2. Estrutura

```
src/
  app/
    (store)/            loja: home, perfumes, perfume/[slug], carrinho, checkout, pedido/[id],
                        conta/*, favoritos, entrar, cadastro, recuperar-senha, [pagina] (institucionais), contato
    admin/              entrar, mfa e (painel)/* — todas as telas administrativas
    api/                checkout, cart/quote, shipping, search, orders/[id]/{pay,status},
                        webhooks/stone, cron/*, admin/{export,cnpj}, contact, account/export
    auth/callback       troca do código de e-mail por sessão
  components/           store/*, admin/*, ui/*
  lib/
    payments/           stone-core (puro, testado), stone-client (HTTP), service (orquestração), webhook-auth
    supabase/           clientes server, browser, service_role e middleware
    auth.ts             requireUser / requireAdmin (papel + MFA)
    validation.ts       esquemas zod (CPF, CEP, telefone, checkout)
  middleware.ts         sessão + proteção de /conta, /checkout e /admin
supabase/
  migrations/           schema, funções, RLS, storage + dados iniciais, catálogo/busca
  tests/                testes SQL (regras de negócio e RLS) + run.sh
  seed_teste.sql        produtos FICTÍCIOS apenas para sandbox
  config.toml           configuração do Supabase CLI (MFA, senha, rate limit)
tests/                  testes unitários (node:test)
docs/                   STONE.md, SEGURANCA.md
```

### Fluxo de um pedido

1. O navegador envia apenas IDs de variante e quantidades (`/api/checkout`).
2. A função `create_order` (Postgres, transação única) trava as linhas de estoque, recalcula preços promocionais, cupom, frete, desconto Pix e parcelas a partir do banco, reserva o estoque e grava o pedido. Chave de idempotência impede pedidos duplicados por clique repetido.
3. `startPayment` cria a cobrança na Stone com `Idempotency-Key` própria por tentativa e bloqueia novas cobranças se já houver uma aprovada ou em processamento.
4. Cartão: o número e o CVV vão do navegador **direto para a Stone** (tokenização); o servidor recebe só o token. Nada de cartão é gravado no Supabase.
5. Pix: QR Code e copia e cola exibidos na página do pedido, que consulta o status a cada 5 s.
6. Confirmação: webhook autenticado → o sistema **reconsulta a Stone** (não confia no corpo do webhook) → atualiza pagamento e pedido. Um cron de conciliação cobre webhooks perdidos.
7. Pedidos não pagos expiram (cron) e devolvem estoque e cupom automaticamente.

---

## 3. Configurar o Supabase

1. Crie um projeto em <https://supabase.com> (região São Paulo, `sa-east-1`).
2. Aplique as migrations, em ordem:
   - com a CLI: `supabase link --project-ref SEU_REF && supabase db push`
   - ou cole cada arquivo de `supabase/migrations/` no **SQL Editor**, na ordem do nome.
3. **Authentication → URL Configuration**: Site URL = `https://seu-dominio.com.br`; Redirect URLs = `https://seu-dominio.com.br/auth/callback` (e `http://localhost:3000/auth/callback` para desenvolvimento).
4. **Authentication → Providers → Email**: confirmação de e-mail ligada; senha mínima 10 caracteres.
5. **Authentication → Multi-Factor**: habilite **TOTP** (obrigatório para o painel).
6. **Authentication → SMTP**: configure um SMTP próprio (o SMTP padrão do Supabase tem limite baixo de envios). Traduza os modelos de e-mail para português em **Email Templates**.
7. Crie o primeiro administrador:
   - cadastre-se na loja (`/cadastro`) com o e-mail do proprietário e confirme o e-mail;
   - no SQL Editor:
     ```sql
     insert into public.admin_users (user_id, role)
     select id, 'owner' from auth.users where email = 'SEU-EMAIL@dominio.com.br';
     ```
   - acesse `/admin/entrar`, faça login e cadastre o aplicativo autenticador.
8. Copie **Project URL**, **anon key** e **service_role key** (Project Settings → API) para as variáveis de ambiente.

---

## 4. Rodar localmente

Requisitos: Node 20+.

```bash
npm install
cp .env.example .env.local    # preencha Supabase; Stone pode ficar vazio no início
npm run dev                   # http://localhost:3000
npm test                      # testes unitários
```

Para testar o fluxo de compra no sandbox, execute `supabase/seed_teste.sql` **somente no projeto de testes**.

---

## 5. Publicar na Vercel

1. Envie o código para um repositório GitHub e importe em <https://vercel.com/new>.
2. Cadastre todas as variáveis de `.env.example` em **Settings → Environment Variables** (Production e Preview). `NEXT_PUBLIC_SITE_URL` deve ser o domínio final, sem barra no fim.
3. Gere `CRON_SECRET` com `openssl rand -hex 32`.
4. **Crons** (`vercel.json`): expiração de pedidos a cada 15 min e conciliação de pagamentos a cada hora. O plano Hobby da Vercel só permite crons diários; no Hobby, altere os horários para uma vez por dia ou use o plano Pro.
5. Conecte o domínio em **Settings → Domains** e atualize as URLs do Supabase (passo 3.3).
6. Configure o webhook na Stone apontando para `https://seu-dominio.com.br/api/webhooks/stone` (ver `docs/STONE.md`).

---

## 6. Credenciais necessárias (somente estas)

| O quê | Onde obter | Variável |
|---|---|---|
| URL e chaves do Supabase | Supabase → Project Settings → API | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Confirmação do produto Stone | Seu gerente/suporte Stone | `STONE_API_PRODUCT` |
| Chaves de teste e de produção Stone | Painel Stone de e-commerce → Desenvolvedores/Chaves | `STONE_SECRET_KEY`, `NEXT_PUBLIC_STONE_PUBLIC_KEY` |
| Usuário e senha do webhook | Você define e cadastra no painel Stone | `STONE_WEBHOOK_USER`, `STONE_WEBHOOK_PASSWORD` |
| Segredo do cron | `openssl rand -hex 32` | `CRON_SECRET` |

Insira as chaves **apenas** nas variáveis de ambiente da Vercel (ou no `.env.local`, que não vai para o Git). Não envie chaves por e-mail, WhatsApp ou chat, e não as coloque no código.

Dados a preencher pelo painel (não são segredos): razão social e endereço, e-mail e telefone de atendimento, número do WhatsApp, tabela de frete, regras de parcelamento e desconto Pix.

---

## 7. Testes

| Comando | O que testa |
|---|---|
| `npm test` | 14 testes: montagem do pedido para a Stone (valores, desconto distribuído, token de cartão), mapeamento de status, recusas, autenticação de webhook, CPF/CNPJ/CEP, CSV seguro, moeda e parcelas |
| `DATABASE_URL=postgres://... npm run db:test` | 41 testes SQL num banco descartável: cálculo de preço/cupom/frete no servidor, reserva e devolução de estoque, idempotência, limite de cupom, parcelas, máquina de estados, pagamento tardio, RLS entre clientes, bloqueio de admin sem MFA, auditoria, busca com acento e erro de digitação |
| `npm run typecheck` / `npm run build` | Tipagem e build do Next.js |

Roteiro manual no sandbox Stone: veja `docs/STONE.md` → "Testes antes de produção".

---

## 8. Antes de publicar

Siga o checklist em **`docs/SEGURANCA.md`**.

---

## 9. PRIME Perfumaria e Importados (atualização)

- **Marca:** arquivos em `public/brand/` (SVG e PNG transparentes, versões horizontal/vertical e negativo) e favicon em `src/app/icon.png`. Gerador: `docs/marca/gerar-logo.py`.
- **E-mails:** modelos com a identidade em `docs/emails/` — cole em Supabase → Authentication → Email Templates.
- **Catálogo:** tipos de produto (perfume, acessório, eletrônico, importado), categorias e subcategorias, variações por volume, cor e opção, modelos de celular compatíveis (`/admin/modelos`) e "mais vendidos" calculado a partir de pedidos pagos.
- **Rotas:** `/produtos` (catálogo com filtros) e `/produto/[slug]`; `/perfumes` redireciona.
- **Selos de segurança:** a seção "Compre com segurança" e o rodapé só exibem itens de pagamento (Stone, Pix, cartão) quando a integração estiver ativa.
