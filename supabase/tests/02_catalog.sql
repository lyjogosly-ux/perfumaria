-- Testes de busca/catálogo (executar após as migrations)
begin;
create or replace function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FALHOU: %', msg; end if; raise notice 'ok - %', msg; end $$;

insert into public.brands (id, name, slug) values ('10000000-0000-0000-0000-000000000009', 'Maison Exemplo', 'maison-exemplo');
insert into public.products (id, name, slug, brand_id, gender, origin, active, top_notes, family_id)
values ('20000000-0000-0000-0000-000000000009', 'Âmbar Noturno', 'ambar-noturno', '10000000-0000-0000-0000-000000000009', 'masculino', 'arabe', true, '{açafrão,rosa}',
  (select id from public.olfactory_families where slug = 'oriental')),
 ('20000000-0000-0000-0000-000000000010', 'Rascunho', 'rascunho', '10000000-0000-0000-0000-000000000009', 'feminino', 'nacional', false, '{}', null);
insert into public.product_variants (product_id, volume_ml, sku, price_cents, stock) values
 ('20000000-0000-0000-0000-000000000009', 100, 'AMB-100', 39900, 2),
 ('20000000-0000-0000-0000-000000000010', 50, 'RAS-50', 10000, 2);

set local role anon;
select pg_temp.ok((public.catalog_search() ->> 'total')::int = 1, 'catálogo lista só produtos ativos');
select pg_temp.ok((public.catalog_search('ambar') ->> 'total')::int = 1, 'busca ignora acento');
select pg_temp.ok((public.catalog_search('acafrao') ->> 'total')::int = 1, 'busca encontra por nota olfativa');
select pg_temp.ok((public.catalog_search('noturmo') ->> 'total')::int = 1, 'busca tolera erro de digitação');
select pg_temp.ok((public.catalog_search(p_gender => 'feminino') ->> 'total')::int = 0, 'filtro por gênero');
select pg_temp.ok((public.catalog_search(p_families => array['oriental'], p_volume => 100) ->> 'total')::int = 1, 'filtro família + volume');
select pg_temp.ok((public.catalog_search(p_max_cents => 30000) ->> 'total')::int = 0, 'filtro preço máximo');
select pg_temp.ok((select count(*) from public.search_suggest('maison')) >= 1, 'sugestões de busca');
reset role;
rollback;
