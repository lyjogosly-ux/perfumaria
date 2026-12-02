# Checklist de segurança antes da publicação

## Credenciais
- [ ] `.env.local` não está no Git (`git status` não deve listá-lo; `.gitignore` já o exclui).
- [ ] `SUPABASE_SERVICE_ROLE_KEY`, `STONE_SECRET_KEY`, `STONE_WEBHOOK_PASSWORD` e `CRON_SECRET` existem só na Vercel e não começam com `NEXT_PUBLIC_`.
- [ ] Busca no código não encontra chaves: `grep -rE "sk_(test_)?[A-Za-z0-9]{10}|service_role" src` (só deve aparecer o nome da variável).
- [ ] Chaves de produção e de teste estão nos ambientes corretos da Vercel (Production × Preview).

## Supabase
- [ ] Todas as 5 migrations aplicadas; `select tablename from pg_tables where schemaname='public' and not rowsecurity;` retorna vazio.
- [ ] Rodar **Advisors → Security** no painel Supabase e resolver alertas.
- [ ] MFA TOTP habilitado; todos os administradores com MFA ativo (`/admin/usuarios`).
- [ ] Confirmação de e-mail ligada; SMTP próprio configurado; URLs de redirecionamento só do seu domínio.
- [ ] Backups automáticos ativos (plano Pro recomendado para PITR).
- [ ] `npm run db:test` passando num banco de teste.

## Aplicação
- [ ] `npm run build` sem erros e `npm test` passando.
- [ ] Domínio com HTTPS; cabeçalhos ativos (verifique em <https://securityheaders.com>): CSP, HSTS, X-Frame-Options, nosniff.
- [ ] `/admin` sem login redireciona para `/admin/entrar`; admin sem MFA não acessa nada.
- [ ] Conta de cliente A não abre `/pedido/<id-do-cliente-B>` (404).
- [ ] Alterar preço no navegador (DevTools) não altera o valor cobrado (o servidor recalcula).
- [ ] Rate limit: 9 tentativas seguidas de login retornam "Muitas tentativas".
- [ ] `/api/cron/*` sem o cabeçalho correto retorna 401.

## Pagamentos
- [ ] Checklist de `docs/STONE.md` concluído no sandbox.
- [ ] Webhook com autenticação Basic; teste de senha errada retorna 401.
- [ ] Nenhum número de cartão/CVV aparece em `payments.raw` (o sistema remove esses campos) nem nos logs da Vercel.
- [ ] Descritor da fatura configurado (até 13 caracteres).

## LGPD
- [ ] Política de privacidade revisada e com e-mail do encarregado/atendimento preenchido.
- [ ] Dados da empresa (razão social, endereço) preenchidos em `/admin/configuracoes`.
- [ ] Rotina para responder solicitações em `/admin/mensagens` (sugestão: até 15 dias).
- [ ] Consentimento de marketing é opcional e desmarcado por padrão (já implementado).

## Operação
- [ ] Tabela de frete cadastrada e testada com CEPs de capitais e do interior.
- [ ] Crons ativos na Vercel (Settings → Cron Jobs) — ver observação sobre o plano Hobby no README.
- [ ] Alertas de erro: Vercel → Logs/Observability configurado para avisar falhas em `/api/webhooks/stone` e `/api/checkout`.

## Proteções implementadas (referência)
| Ameaça | Proteção |
|---|---|
| SQL Injection | Supabase/PostgREST com consultas parametrizadas; funções SQL sem SQL dinâmico com dados do usuário |
| XSS | React escapa conteúdo; textos editáveis renderizados como texto puro; CSP |
| CSRF | Server Actions do Next verificam origem; rotas POST checam `Origin`; cookies SameSite |
| Manipulação de preço | `create_order` calcula tudo no banco a partir de IDs |
| Corrida de estoque | `SELECT … FOR UPDATE` em ordem fixa + `CHECK (stock >= 0)` |
| Cobrança duplicada | Idempotência no pedido, no pagamento (Idempotency-Key) e no webhook |
| Acesso indevido | RLS em todas as tabelas; painel exige papel + MFA (aal2) no app e no banco |
| Força bruta | Rate limit em login, cadastro, recuperação, checkout, contato e busca |
| Webhook falso | Basic Auth + reconsulta na API da Stone |
| Auditoria | Gatilhos gravam alterações de catálogo, cupons, banners, configurações, usuários, estornos e status de pedidos |
