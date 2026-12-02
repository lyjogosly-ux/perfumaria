-- =====================================================================
-- PRIME: catálogo multi-categoria (perfumes + acessórios + importados)
-- Tipos de produto, subcategorias, modelos de celular compatíveis,
-- variações por cor/opção e "mais vendidos" com base em vendas reais.
-- =====================================================================

create type public.product_type as enum ('perfume', 'acessorio', 'eletronico', 'importado');

alter table public.products
  add column product_type public.product_type not null default 'perfume',
  alter column gender drop not null,
  alter column origin drop not null;
create index on public.products(product_type, active);
create index on public.products(category_id);

-- Variações: volume (perfumes), cor e/ou opção livre (acessórios)
alter table public.product_variants
  alter column volume_ml drop not null,
  add column color text,
  add column color_hex text check (color_hex is null or color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  add column option_label text;
alter table public.product_variants drop constraint product_variants_product_id_volume_ml_key;
create unique index product_variants_unique_option on public.product_variants
  (product_id, coalesce(volume_ml, 0), coalesce(lower(color), ''), coalesce(lower(option_label), ''));

create or replace function public.variant_label(v public.product_variants)
returns text language sql immutable set search_path = public as $$
  select nullif(concat_ws(' · ',
    case when v.volume_ml is not null then v.volume_ml || ' ml' end,
    v.color, v.option_label), '')
$$;

alter table public.order_items
  alter column volume_ml drop not null,
  add column variant_label text;

-- Preenche o rótulo da variação nos itens do pedido (sem alterar create_order)
create or replace function public.fill_order_item_label()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.variant_label is null and new.variant_id is not null then
    select public.variant_label(v) into new.variant_label from public.product_variants v where v.id = new.variant_id;
  end if;
  return new;
end $$;
create trigger order_items_label before insert on public.order_items
  for each row execute function public.fill_order_item_label();
revoke execute on function public.fill_order_item_label() from public, anon, authenticated;

-- Modelos de celular e compatibilidade
create table public.phone_models (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (brand in ('Apple', 'Samsung', 'Motorola', 'Xiaomi', 'Outros')),
  name text not null,
  slug text not null unique,
  sort int not null default 0,
  active boolean not null default true,
  unique (brand, name)
);
create table public.product_compat (
  product_id uuid not null references public.products(id) on delete cascade,
  model_id uuid not null references public.phone_models(id) on delete cascade,
  primary key (product_id, model_id)
);
create index on public.product_compat(model_id);

alter table public.phone_models enable row level security;
alter table public.phone_models force row level security;
alter table public.product_compat enable row level security;
alter table public.product_compat force row level security;
create policy phone_models_public on public.phone_models for select using (active or public.is_admin('viewer'));
create policy phone_models_admin on public.phone_models for all using (public.is_admin('manager')) with check (public.is_admin('manager'));
create policy compat_public on public.product_compat for select using (true);
create policy compat_admin on public.product_compat for all using (public.is_admin('operator')) with check (public.is_admin('operator'));
create trigger audit_phone_models after insert or update or delete on public.phone_models for each row execute function public.audit_trigger();

-- Vendas reais agregadas por produto (somente pedidos pagos). Expõe só contagens.
create or replace function public.product_sales()
returns table (product_id uuid, qty bigint)
language sql stable security definer set search_path = public as $$
  select i.product_id, sum(i.quantity)
  from public.order_items i join public.orders o on o.id = i.order_id
  where o.status in ('paid', 'processing', 'shipped', 'delivered') and i.product_id is not null
  group by i.product_id
$$;
grant execute on function public.product_sales() to anon, authenticated;

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
drop function if exists public.catalog_search(text, public.gender, public.origin, text[], text[], int, int, int, boolean, boolean, text, int, int);
drop function if exists public.search_suggest(text);
drop view if exists public.catalog_products;

create view public.catalog_products with (security_invoker = true) as
select
  p.id, p.name, p.slug, p.product_type, p.gender, p.origin, p.concentration, p.short_description,
  p.featured, p.created_at, p.top_notes, p.heart_notes, p.base_notes,
  b.name as brand_name, b.slug as brand_slug,
  f.name as family_name, f.slug as family_slug,
  c.slug as category_slug, c.name as category_name, pc.slug as parent_category_slug,
  agg.min_price_cents, agg.min_list_price_cents, agg.total_stock, agg.volumes, agg.colors, agg.variant_count,
  coalesce((select array_agg(m.slug) from public.product_compat x join public.phone_models m on m.id = x.model_id where x.product_id = p.id), '{}') as models,
  coalesce((select array_agg(distinct lower(m.brand)) from public.product_compat x join public.phone_models m on m.id = x.model_id where x.product_id = p.id), '{}') as compat_brands,
  (select pi.path from public.product_images pi where pi.product_id = p.id order by pi.sort, pi.created_at limit 1) as cover_path,
  p.search
from public.products p
left join public.brands b on b.id = p.brand_id
left join public.olfactory_families f on f.id = p.family_id
left join public.categories c on c.id = p.category_id
left join public.categories pc on pc.id = c.parent_id
join lateral (
  select
    min(public.effective_price(v)) as min_price_cents,
    min(v.price_cents) as min_list_price_cents,
    sum(v.stock)::int as total_stock,
    coalesce(array_agg(distinct v.volume_ml) filter (where v.volume_ml is not null), '{}') as volumes,
    coalesce(array_agg(distinct v.color) filter (where v.color is not null), '{}') as colors,
    count(*)::int as variant_count
  from public.product_variants v where v.product_id = p.id and v.active
) agg on agg.min_price_cents is not null
where p.active;
grant select on public.catalog_products to anon, authenticated;

create or replace function public.catalog_search(
  p_q text default null,
  p_gender public.gender default null,
  p_origin public.origin default null,
  p_brands text[] default null,
  p_families text[] default null,
  p_volume int default null,
  p_min_cents int default null,
  p_max_cents int default null,
  p_in_stock boolean default false,
  p_on_sale boolean default false,
  p_sort text default 'relevancia',
  p_limit int default 24,
  p_offset int default 0,
  p_type public.product_type default null,
  p_categories text[] default null,
  p_models text[] default null,
  p_compat text default null,
  p_colors text[] default null,
  p_only_sold boolean default false
) returns jsonb
language plpgsql stable security invoker set search_path = public, extensions as $$
declare
  v_q text := nullif(trim(coalesce(p_q, '')), '');
  v_tsq tsquery;
  v_norm text;
  result jsonb;
begin
  if v_q is not null then
    v_norm := public.f_unaccent(lower(v_q));
    v_tsq := websearch_to_tsquery('portuguese'::regconfig, v_norm);
  end if;
  with sales as (select * from public.product_sales()),
  base as (
    select c.*, coalesce(s.qty, 0) as sold,
      case when v_q is null then 0
        else ts_rank(c.search, v_tsq) * 2
           + extensions.word_similarity(v_norm, public.f_unaccent(lower(c.name)))
           + extensions.word_similarity(v_norm, public.f_unaccent(lower(coalesce(c.brand_name, ''))))
      end as rank
    from public.catalog_products c
    left join sales s on s.product_id = c.id
    where (p_gender is null or c.gender = p_gender)
      and (p_origin is null or c.origin = p_origin)
      and (p_type is null or c.product_type = p_type)
      and (p_brands is null or c.brand_slug = any(p_brands))
      and (p_families is null or c.family_slug = any(p_families))
      and (p_categories is null or c.category_slug = any(p_categories) or c.parent_category_slug = any(p_categories))
      and (p_models is null or c.models && p_models)
      and (p_compat is null or p_compat = any(c.compat_brands))
      and (p_colors is null or exists (select 1 from unnest(c.colors) col where lower(col) = any(select lower(x) from unnest(p_colors) x)))
      and (p_volume is null or p_volume = any(c.volumes))
      and (p_min_cents is null or c.min_price_cents >= p_min_cents)
      and (p_max_cents is null or c.min_price_cents <= p_max_cents)
      and (not p_in_stock or c.total_stock > 0)
      and (not p_on_sale or c.min_price_cents < c.min_list_price_cents)
      and (not p_only_sold or coalesce(s.qty, 0) > 0)
      and (v_q is null
        or c.search @@ v_tsq
        or v_norm operator(extensions.<%) public.f_unaccent(lower(c.name))
        or v_norm operator(extensions.<%) public.f_unaccent(lower(coalesce(c.brand_name, '')))
        or public.f_unaccent(lower(c.name || ' ' || coalesce(c.brand_name, '') || ' ' || coalesce(c.category_name, '') || ' ' || array_to_string(c.models, ' '))) like '%' || v_norm || '%')
  ), page as (
    select * from base
    order by
      case when p_sort = 'relevancia' and v_q is not null then rank end desc nulls last,
      case when p_sort = 'mais-vendidos' then sold end desc,
      case when p_sort = 'menor-preco' then min_price_cents end asc,
      case when p_sort = 'maior-preco' then min_price_cents end desc,
      case when p_sort = 'novidades' then created_at end desc,
      case when p_sort = 'nome' then name end asc,
      (total_stock > 0) desc, featured desc, created_at desc
    limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'slug', slug, 'product_type', product_type, 'gender', gender, 'origin', origin,
      'concentration', concentration, 'brand_name', brand_name, 'brand_slug', brand_slug,
      'family_name', family_name, 'category_name', category_name, 'min_price_cents', min_price_cents,
      'min_list_price_cents', min_list_price_cents, 'in_stock', total_stock > 0,
      'volumes', volumes, 'colors', colors, 'variant_count', variant_count, 'cover_path', cover_path,
      'top_notes', top_notes, 'sold', sold)) from page), '[]'::jsonb)
  ) into result;
  return result;
end $$;
grant execute on function public.catalog_search to anon, authenticated;

create or replace function public.search_suggest(p_q text)
returns table (kind text, label text, slug text)
language sql stable security invoker set search_path = public, extensions as $$
  (select 'produto', c.name || coalesce(' — ' || c.brand_name, ''), c.slug
   from public.catalog_products c
   where public.f_unaccent(lower(c.name || ' ' || coalesce(c.brand_name, '') || ' ' || coalesce(c.category_name, ''))) like '%' || public.f_unaccent(lower(trim(p_q))) || '%'
      or public.f_unaccent(lower(trim(p_q))) operator(extensions.<%) public.f_unaccent(lower(c.name))
   order by extensions.word_similarity(public.f_unaccent(lower(trim(p_q))), public.f_unaccent(lower(c.name))) desc
   limit 6)
  union all
  (select 'marca', b.name, b.slug from public.brands b
   where b.active and public.f_unaccent(lower(b.name)) like public.f_unaccent(lower(trim(p_q))) || '%'
   limit 3)
  union all
  (select 'categoria', c.name, c.slug from public.categories c
   where c.active and public.f_unaccent(lower(c.name)) like '%' || public.f_unaccent(lower(trim(p_q))) || '%'
   limit 3)
$$;
grant execute on function public.search_suggest(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Árvore de categorias
-- ---------------------------------------------------------------------
insert into public.categories (name, slug, sort) values
  ('Perfumaria', 'perfumaria', 1),
  ('Acessórios para iPhone', 'acessorios-iphone', 2),
  ('Acessórios para Samsung', 'acessorios-samsung', 3),
  ('Acessórios em geral', 'acessorios-gerais', 4),
  ('Ofertas', 'ofertas', 5)
on conflict (slug) do nothing;

update public.categories set parent_id = (select id from public.categories where slug = 'perfumaria'), sort = 1 where slug = 'perfumes';
update public.categories set name = 'Kits de perfumes', slug = 'kits-de-perfumes', sort = 2, parent_id = (select id from public.categories where slug = 'perfumaria') where slug = 'kits';
update public.categories set parent_id = (select id from public.categories where slug = 'perfumaria'), sort = 3 where slug = 'miniaturas';

insert into public.categories (name, slug, sort, parent_id)
select x.name, x.slug, x.sort, (select id from public.categories where slug = x.parent)
from (values
  ('Capinhas', 'iphone-capinhas', 1, 'acessorios-iphone'),
  ('Películas', 'iphone-peliculas', 2, 'acessorios-iphone'),
  ('Carregadores', 'iphone-carregadores', 3, 'acessorios-iphone'),
  ('Cabos USB-C e Lightning', 'iphone-cabos', 4, 'acessorios-iphone'),
  ('Compatíveis com MagSafe', 'iphone-magsafe', 5, 'acessorios-iphone'),
  ('Fones de ouvido', 'iphone-fones', 6, 'acessorios-iphone'),
  ('Suportes', 'iphone-suportes', 7, 'acessorios-iphone'),
  ('Power banks', 'iphone-power-banks', 8, 'acessorios-iphone'),
  ('Capinhas', 'samsung-capinhas', 1, 'acessorios-samsung'),
  ('Películas', 'samsung-peliculas', 2, 'acessorios-samsung'),
  ('Carregadores', 'samsung-carregadores', 3, 'acessorios-samsung'),
  ('Cabos', 'samsung-cabos', 4, 'acessorios-samsung'),
  ('Fones de ouvido', 'samsung-fones', 5, 'acessorios-samsung'),
  ('Acessórios linha Galaxy', 'samsung-galaxy', 6, 'acessorios-samsung'),
  ('Caixas de som Bluetooth', 'caixas-de-som', 1, 'acessorios-gerais'),
  ('Fones Bluetooth', 'fones-bluetooth', 2, 'acessorios-gerais'),
  ('Carregadores portáteis', 'carregadores-portateis', 3, 'acessorios-gerais'),
  ('Adaptadores', 'adaptadores', 4, 'acessorios-gerais'),
  ('Suportes veiculares', 'suportes-veiculares', 5, 'acessorios-gerais'),
  ('Acessórios eletrônicos', 'eletronicos', 6, 'acessorios-gerais'),
  ('Importados diversos', 'importados-diversos', 7, 'acessorios-gerais'),
  ('Combos', 'combos', 1, 'ofertas')
) as x(name, slug, sort, parent)
on conflict (slug) do nothing;

insert into public.phone_models (brand, name, slug, sort) values
  ('Apple', 'iPhone 16 Pro Max', 'iphone-16-pro-max', 1), ('Apple', 'iPhone 16 Pro', 'iphone-16-pro', 2),
  ('Apple', 'iPhone 16 Plus', 'iphone-16-plus', 3), ('Apple', 'iPhone 16', 'iphone-16', 4),
  ('Apple', 'iPhone 15 Pro Max', 'iphone-15-pro-max', 5), ('Apple', 'iPhone 15 Pro', 'iphone-15-pro', 6),
  ('Apple', 'iPhone 15', 'iphone-15', 7), ('Apple', 'iPhone 14', 'iphone-14', 8),
  ('Apple', 'iPhone 13', 'iphone-13', 9), ('Apple', 'iPhone 12', 'iphone-12', 10),
  ('Samsung', 'Galaxy S25 Ultra', 'galaxy-s25-ultra', 1), ('Samsung', 'Galaxy S25', 'galaxy-s25', 2),
  ('Samsung', 'Galaxy S24 Ultra', 'galaxy-s24-ultra', 3), ('Samsung', 'Galaxy S24', 'galaxy-s24', 4),
  ('Samsung', 'Galaxy A55', 'galaxy-a55', 5), ('Samsung', 'Galaxy A35', 'galaxy-a35', 6),
  ('Samsung', 'Galaxy A15', 'galaxy-a15', 7)
on conflict do nothing;
