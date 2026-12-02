-- =====================================================================
-- DADOS DE TESTE — use apenas em ambiente de desenvolvimento/sandbox.
-- NÃO execute em produção: os produtos abaixo são fictícios.
-- =====================================================================
insert into public.brands (name, slug, origin) values ('Marca de Teste', 'marca-de-teste', 'importado') on conflict do nothing;

insert into public.products (name, slug, brand_id, family_id, gender, origin, concentration, short_description, top_notes, heart_notes, base_notes, active, featured)
select 'Perfume de Teste ' || n, 'perfume-de-teste-' || n, b.id,
  (select id from public.olfactory_families order by sort offset (n % 8) limit 1),
  (array['feminino','masculino','unissex'])[1 + n % 3]::public.gender,
  (array['importado','arabe','nacional'])[1 + n % 3]::public.origin,
  'Eau de Parfum', 'Produto fictício para testar o fluxo de compra no ambiente de testes.',
  '{bergamota,limão}', '{rosa,jasmim}', '{âmbar,baunilha,oud}', true, n <= 4
from generate_series(1, 8) n cross join (select id from public.brands where slug = 'marca-de-teste') b
on conflict (slug) do nothing;

insert into public.product_variants (product_id, volume_ml, sku, price_cents, stock)
select p.id, v.ml, 'TESTE-' || right(p.slug, 1) || '-' || v.ml, v.price, 20
from public.products p cross join (values (50, 19990), (100, 29990)) v(ml, price)
where p.slug like 'perfume-de-teste-%'
on conflict do nothing;

insert into public.shipping_rules (name, cep_start, cep_end, price_cents, free_above_cents, days_min, days_max)
values ('Entrega padrão (teste)', '01000000', '99999999', 2990, 50000, 3, 10);

insert into public.coupons (code, type, value, description) values ('TESTE10', 'percent', 10, 'Cupom de teste') on conflict do nothing;
