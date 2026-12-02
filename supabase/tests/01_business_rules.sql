-- Testes de regras de negócio e RLS. Execute após as migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/01_business_rules.sql
-- Tudo roda dentro de uma transação e é desfeito ao final (ROLLBACK).
begin;

create or replace function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- Dados de teste
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'cliente.a@teste.local'),
  ('00000000-0000-0000-0000-00000000000b', 'cliente.b@teste.local'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@teste.local');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');

insert into public.brands (id, name, slug) values ('10000000-0000-0000-0000-000000000001', 'Marca Teste', 'marca-teste');
insert into public.products (id, name, slug, brand_id, gender, origin, active, top_notes)
values ('20000000-0000-0000-0000-000000000001', 'Perfume Teste', 'perfume-teste', '10000000-0000-0000-0000-000000000001', 'unissex', 'importado', true, '{bergamota}');
insert into public.product_variants (id, product_id, volume_ml, sku, price_cents, promo_price_cents, stock)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 100, 'TESTE-100', 50000, 45000, 3);
insert into public.shipping_rules (name, cep_start, cep_end, price_cents, free_above_cents, days_min, days_max)
values ('Sudeste', '01000000', '39999999', 2500, 100000, 2, 5);
insert into public.coupons (code, type, value) values ('BEMVINDO10', 'percent', 10);

-- ---------- create_order como backend ----------
set local role service_role;

select pg_temp.ok(
  (select count(*) from public.quote_shipping('01310-100', 10000, 1)) = 1, 'frete encontrado para CEP coberto');
select pg_temp.ok(
  (select count(*) from public.quote_shipping('69900000', 10000, 1)) = 0, 'sem frete para CEP fora da tabela');

select public.create_order(
  '00000000-0000-0000-0000-00000000000a',
  '{"name":"Cliente A","email":"cliente.a@teste.local","cpf":"52998224725"}',
  '{"cep":"01310-100","street":"Av. Paulista","number":"1000","district":"Bela Vista","city":"São Paulo","state":"SP","recipient":"Cliente A"}',
  '[{"variant_id":"30000000-0000-0000-0000-000000000001","quantity":2}]',
  'bemvindo10', 'credit_card', 3, 'idem-1') as order_id \gset

select pg_temp.ok((select subtotal_cents from public.orders where id = :'order_id') = 90000, 'subtotal usa preço promocional do banco');
select pg_temp.ok((select discount_cents from public.orders where id = :'order_id') = 9000, 'cupom de 10% aplicado no servidor');
select pg_temp.ok((select shipping_cents from public.orders where id = :'order_id') = 2500, 'frete cobrado abaixo do mínimo de frete grátis');
select pg_temp.ok((select total_cents from public.orders where id = :'order_id') = 83500, 'total = 90000 - 9000 + 2500');
select pg_temp.ok((select stock from public.product_variants where sku = 'TESTE-100') = 1, 'estoque reservado (3 - 2)');
select pg_temp.ok((select uses from public.coupons where code = 'BEMVINDO10') = 1, 'uso do cupom contabilizado');

-- Idempotência
select pg_temp.ok(public.create_order(
  '00000000-0000-0000-0000-00000000000a', '{}', '{"cep":"01310100"}',
  '[{"variant_id":"30000000-0000-0000-0000-000000000001","quantity":1}]', null, 'pix', 1, 'idem-1') = :'order_id'::uuid,
  'mesma chave de idempotência devolve o mesmo pedido');
select pg_temp.ok((select stock from public.product_variants where sku = 'TESTE-100') = 1, 'repetição não reserva estoque de novo');

-- Estoque insuficiente
do $$ begin
  perform public.create_order('00000000-0000-0000-0000-00000000000b', '{}', '{"cep":"01310100"}',
    '[{"variant_id":"30000000-0000-0000-0000-000000000001","quantity":5}]', null, 'pix', 1, 'idem-2');
  raise exception 'deveria ter falhado';
exception when sqlstate 'P0001' then
  if sqlerrm not like 'ESTOQUE_INSUFICIENTE%' then raise; end if;
  raise notice 'ok - bloqueia compra acima do estoque';
end $$;

-- Cupom repetido pelo mesmo cliente
do $$ begin
  perform public.create_order('00000000-0000-0000-0000-00000000000a', '{}', '{"cep":"01310100"}',
    '[{"variant_id":"30000000-0000-0000-0000-000000000001","quantity":1}]', 'BEMVINDO10', 'pix', 1, 'idem-3');
  raise exception 'deveria ter falhado';
exception when sqlstate 'P0001' then
  if sqlerrm not like 'CUPOM:%' then raise; end if;
  raise notice 'ok - limite de uso do cupom por cliente';
end $$;

-- Parcelamento acima do permitido
do $$ begin
  perform public.create_order('00000000-0000-0000-0000-00000000000b', '{}', '{"cep":"01310100"}',
    '[{"variant_id":"30000000-0000-0000-0000-000000000001","quantity":1}]', null, 'credit_card', 12, 'idem-4');
  raise exception 'deveria ter falhado';
exception when sqlstate 'P0001' then
  if sqlerrm <> 'PARCELAS_INVALIDAS' then raise; end if;
  raise notice 'ok - parcelas acima do limite configurado são recusadas';
end $$;

-- Cancelamento devolve estoque e cupom; repetir não duplica
select public.transition_order(:'order_id', 'canceled', 'teste');
select public.release_order_stock(:'order_id');
select pg_temp.ok((select stock from public.product_variants where sku = 'TESTE-100') = 3, 'cancelamento devolve estoque uma única vez');
select pg_temp.ok((select uses from public.coupons where code = 'BEMVINDO10') = 0, 'cancelamento devolve o uso do cupom');

-- Pagamento tardio reserva de novo
select public.transition_order(:'order_id', 'paid', 'webhook tardio');
select pg_temp.ok((select stock from public.product_variants where sku = 'TESTE-100') = 1, 'pagamento tardio reserva o estoque novamente');

-- Transição inválida
do $$ begin
  perform public.transition_order((select id from public.orders limit 1), 'pending_payment');
  raise exception 'deveria ter falhado';
exception when sqlstate 'P0001' then raise notice 'ok - máquina de estados bloqueia paid -> pending_payment';
end $$;

reset role;

-- ---------- RLS ----------
-- Cliente B não enxerga pedido do cliente A
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select set_config('request.jwt.claims', '{"aal":"aal1"}', true);
select pg_temp.ok((select count(*) from public.orders) = 0, 'cliente B não vê pedidos de A');
select pg_temp.ok((select count(*) from public.payments) = 0, 'cliente B não vê pagamentos de A');
select pg_temp.ok((select count(*) from public.coupons) = 0, 'cupons não são listáveis por clientes');

do $$ begin
  perform public.create_order(auth.uid(), '{}', '{"cep":"01310100"}', '[]', null, 'pix', 1, 'x');
  raise exception 'deveria ter falhado';
exception when insufficient_privilege then raise notice 'ok - cliente não executa create_order diretamente';
end $$;

-- Cliente A vê o próprio pedido
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.ok((select count(*) from public.orders) = 1, 'cliente A vê o próprio pedido');
do $$ begin
  perform raw from public.payments;
  raise exception 'deveria ter falhado';
exception when insufficient_privilege then raise notice 'ok - cliente não lê a resposta bruta do gateway';
end $$;
select pg_temp.ok((select count(*) from public.order_notes) = 0, 'cliente não vê observações internas');
do $$ begin
  update public.orders set total_cents = 1;
  raise exception 'deveria ter falhado';
exception when insufficient_privilege then raise notice 'ok - cliente não altera valor do pedido';
end $$;

-- Admin sem MFA (aal1) não escreve no catálogo
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000ad', true);
select set_config('request.jwt.claims', '{"aal":"aal1"}', true);
select pg_temp.ok(not public.is_admin('viewer'), 'admin sem MFA não é tratado como admin');
update public.products set name = 'hack' where slug = 'perfume-teste';
select pg_temp.ok((select name from public.products where slug = 'perfume-teste') = 'Perfume Teste', 'admin sem MFA não altera produto');

-- Admin com MFA (aal2) pode
select set_config('request.jwt.claims', '{"aal":"aal2"}', true);
update public.products set name = 'Perfume Editado' where slug = 'perfume-teste';
select pg_temp.ok((select name from public.products where slug = 'perfume-teste') = 'Perfume Editado', 'admin com MFA altera produto');
select pg_temp.ok((select (public.admin_dashboard(now() - interval '30 days', now()) ->> 'orders_approved')::int) = 1, 'dashboard calcula pedidos aprovados');
reset role;
select pg_temp.ok((select count(*) from public.audit_logs where entity = 'products' and actor_id = '00000000-0000-0000-0000-0000000000ad') = 1, 'alteração registrada na auditoria');

-- Anônimo: só catálogo ativo
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);
select pg_temp.ok((select count(*) from public.products) = 1, 'visitante vê produto ativo');
select pg_temp.ok((select count(*) from public.profiles) = 0, 'visitante não vê perfis');
select pg_temp.ok((select count(*) from public.settings where key = 'payments') = 1, 'visitante lê configurações públicas');
reset role;

rollback;
