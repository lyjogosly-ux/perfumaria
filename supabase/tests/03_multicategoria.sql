-- Testes do catálogo multi-categoria (acessórios, cores, compatibilidade, mais vendidos)
begin;
create or replace function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FALHOU: %', msg; end if; raise notice 'ok - %', msg; end $$;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'c1@teste.local');
insert into public.products (id, name, slug, product_type, category_id, active)
values ('40000000-0000-0000-0000-000000000001', 'Capinha Teste', 'capinha-teste', 'acessorio', (select id from public.categories where slug = 'iphone-capinhas'), true);
insert into public.product_variants (id, product_id, sku, price_cents, stock, color, color_hex) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'CAP-PRETA', 5990, 5, 'Preta', '#000000'),
  ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'CAP-AZUL', 5990, 5, 'Azul', '#1E3A8A');
insert into public.product_compat values ('40000000-0000-0000-0000-000000000001', (select id from public.phone_models where slug = 'iphone-15'));
insert into public.shipping_rules (name, cep_start, cep_end, price_cents) values ('Teste', '01000000', '99999999', 1000);

set local role anon;
select pg_temp.ok((public.catalog_search(p_categories => array['acessorios-iphone']) ->> 'total')::int = 1, 'filtro por categoria-mãe');
select pg_temp.ok((public.catalog_search(p_models => array['iphone-15']) ->> 'total')::int = 1, 'filtro por modelo compatível');
select pg_temp.ok((public.catalog_search(p_compat => 'samsung') ->> 'total')::int = 0, 'filtro por marca do celular');
select pg_temp.ok((public.catalog_search(p_colors => array['azul']) ->> 'total')::int = 1, 'filtro por cor (sem diferenciar maiúsculas)');
select pg_temp.ok((public.catalog_search(p_type => 'acessorio') ->> 'total')::int = 1, 'filtro por tipo de produto');
select pg_temp.ok((public.catalog_search(p_only_sold => true) ->> 'total')::int = 0, 'mais vendidos vazio sem vendas reais');
reset role;

set local role service_role;
select public.create_order('00000000-0000-0000-0000-0000000000c1', '{}', '{"cep":"01310100"}',
  '[{"variant_id":"50000000-0000-0000-0000-000000000002","quantity":2}]', null, 'pix', 1, 'mc-1') as oid \gset
select pg_temp.ok((select variant_label from public.order_items where order_id = :'oid') = 'Azul', 'item do pedido guarda a cor escolhida');
select public.transition_order(:'oid', 'paid');
reset role;

set local role anon;
select pg_temp.ok(((public.catalog_search(p_only_sold => true, p_sort => 'mais-vendidos') -> 'items' -> 0 ->> 'sold')::int) = 2, 'mais vendidos usa vendas pagas reais');
reset role;
rollback;
