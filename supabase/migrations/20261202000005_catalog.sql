-- =====================================================================
-- Busca e catálogo
-- Busca "inteligente": full-text em português sem acento + similaridade
-- (tolera erros de digitação, ex.: "bacarat" encontra "Baccarat").
-- =====================================================================

create or replace view public.catalog_products with (security_invoker = true) as
select
  p.id, p.name, p.slug, p.gender, p.origin, p.concentration, p.short_description,
  p.featured, p.created_at, p.top_notes, p.heart_notes, p.base_notes,
  b.name as brand_name, b.slug as brand_slug,
  f.name as family_name, f.slug as family_slug,
  agg.min_price_cents, agg.min_list_price_cents, agg.total_stock, agg.volumes,
  (select pi.path from public.product_images pi where pi.product_id = p.id order by pi.sort, pi.created_at limit 1) as cover_path,
  p.search
from public.products p
left join public.brands b on b.id = p.brand_id
left join public.olfactory_families f on f.id = p.family_id
join lateral (
  select
    min(public.effective_price(v)) as min_price_cents,
    min(v.price_cents) as min_list_price_cents,
    sum(v.stock)::int as total_stock,
    array_agg(v.volume_ml order by v.volume_ml) as volumes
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
  p_offset int default 0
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

  with base as (
    select c.*,
      case when v_q is null then 0
        else ts_rank(c.search, v_tsq) * 2
           + extensions.word_similarity(v_norm, public.f_unaccent(lower(c.name)))
           + extensions.word_similarity(v_norm, public.f_unaccent(lower(coalesce(c.brand_name, ''))))
      end as rank
    from public.catalog_products c
    where (p_gender is null or c.gender = p_gender)
      and (p_origin is null or c.origin = p_origin)
      and (p_brands is null or c.brand_slug = any(p_brands))
      and (p_families is null or c.family_slug = any(p_families))
      and (p_volume is null or p_volume = any(c.volumes))
      and (p_min_cents is null or c.min_price_cents >= p_min_cents)
      and (p_max_cents is null or c.min_price_cents <= p_max_cents)
      and (not p_in_stock or c.total_stock > 0)
      and (not p_on_sale or c.min_price_cents < c.min_list_price_cents)
      and (v_q is null
        or c.search @@ v_tsq
        or v_norm operator(extensions.<%) public.f_unaccent(lower(c.name))
        or v_norm operator(extensions.<%) public.f_unaccent(lower(coalesce(c.brand_name, '')))
        or public.f_unaccent(lower(c.name || ' ' || coalesce(c.brand_name, ''))) like '%' || v_norm || '%')
  ), page as (
    select * from base
    order by
      case when p_sort = 'relevancia' and v_q is not null then rank end desc nulls last,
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
      'id', id, 'name', name, 'slug', slug, 'gender', gender, 'origin', origin,
      'concentration', concentration, 'brand_name', brand_name, 'brand_slug', brand_slug,
      'family_name', family_name, 'min_price_cents', min_price_cents,
      'min_list_price_cents', min_list_price_cents, 'in_stock', total_stock > 0,
      'volumes', volumes, 'cover_path', cover_path, 'top_notes', top_notes)) from page), '[]'::jsonb)
  ) into result;
  return result;
end $$;

grant execute on function public.catalog_search to anon, authenticated;

-- Sugestões rápidas para o campo de busca (autocompletar)
create or replace function public.search_suggest(p_q text)
returns table (kind text, label text, slug text)
language sql stable security invoker set search_path = public, extensions as $$
  (select 'produto', c.name || coalesce(' — ' || c.brand_name, ''), c.slug
   from public.catalog_products c
   where public.f_unaccent(lower(c.name || ' ' || coalesce(c.brand_name, ''))) like '%' || public.f_unaccent(lower(trim(p_q))) || '%'
      or public.f_unaccent(lower(trim(p_q))) operator(extensions.<%) public.f_unaccent(lower(c.name))
   order by extensions.word_similarity(public.f_unaccent(lower(trim(p_q))), public.f_unaccent(lower(c.name))) desc
   limit 6)
  union all
  (select 'marca', b.name, b.slug from public.brands b
   where b.active and public.f_unaccent(lower(b.name)) like public.f_unaccent(lower(trim(p_q))) || '%'
   limit 3)
$$;
grant execute on function public.search_suggest(text) to anon, authenticated;
