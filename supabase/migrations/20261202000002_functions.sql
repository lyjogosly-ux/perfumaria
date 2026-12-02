-- =====================================================================
-- Regras de negócio no banco (transacionais, executadas no servidor)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Rate limit (janela fixa). Retorna true se a requisição é permitida.
-- ---------------------------------------------------------------------
create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end $$;

-- ---------------------------------------------------------------------
-- Frete por CEP: menor preço entre as regras ativas que cobrem o CEP
-- ---------------------------------------------------------------------
create or replace function public.quote_shipping(p_cep text, p_subtotal_cents int, p_item_count int)
returns table (rule_id uuid, name text, price_cents int, days_min int, days_max int)
language sql stable security definer set search_path = public as $$
  select r.id, r.name,
    case when r.free_above_cents is not null and p_subtotal_cents >= r.free_above_cents then 0
         else r.price_cents + greatest(p_item_count - 1, 0) * r.price_per_extra_item_cents end,
    r.days_min, r.days_max
  from public.shipping_rules r
  where r.active
    and regexp_replace(p_cep, '\D', '', 'g') between r.cep_start and r.cep_end
  order by 3, r.days_max, r.sort
$$;

-- ---------------------------------------------------------------------
-- Cálculo de cupom (não altera nada; usado no carrinho e no pedido)
-- ---------------------------------------------------------------------
create or replace function public.evaluate_coupon(p_code text, p_user_id uuid, p_subtotal_cents int)
returns table (coupon_id uuid, code text, type public.coupon_type, discount_cents int, free_shipping boolean, error text)
language plpgsql stable security definer set search_path = public as $$
declare c public.coupons; v_used int; v_paid int;
begin
  select * into c from public.coupons where coupons.code = upper(trim(p_code));
  if not found or not c.active then
    return query select null::uuid, upper(trim(p_code)), null::public.coupon_type, 0, false, 'Cupom inválido.'; return;
  end if;
  if c.starts_at is not null and now() < c.starts_at then
    return query select c.id, c.code, c.type, 0, false, 'Este cupom ainda não está válido.'; return;
  end if;
  if c.ends_at is not null and now() > c.ends_at then
    return query select c.id, c.code, c.type, 0, false, 'Este cupom expirou.'; return;
  end if;
  if c.max_uses is not null and c.uses >= c.max_uses then
    return query select c.id, c.code, c.type, 0, false, 'Este cupom atingiu o limite de usos.'; return;
  end if;
  if p_subtotal_cents < c.min_order_cents then
    return query select c.id, c.code, c.type, 0, false,
      format('Pedido mínimo de R$ %s para este cupom.', to_char(c.min_order_cents / 100.0, 'FM999G990D00')); return;
  end if;
  if p_user_id is not null then
    select count(*) into v_used from public.coupon_redemptions cr
      join public.orders o on o.id = cr.order_id
      where cr.coupon_id = c.id and cr.user_id = p_user_id and o.status not in ('canceled', 'payment_failed');
    if v_used >= c.per_customer_limit then
      return query select c.id, c.code, c.type, 0, false, 'Você já utilizou este cupom.'; return;
    end if;
    if c.first_purchase_only then
      select count(*) into v_paid from public.orders o
        where o.user_id = p_user_id and o.status in ('paid', 'processing', 'shipped', 'delivered');
      if v_paid > 0 then
        return query select c.id, c.code, c.type, 0, false, 'Cupom válido apenas para a primeira compra.'; return;
      end if;
    end if;
  else
    -- sem login não há como verificar limite por cliente
    return query select c.id, c.code, c.type, 0, false, 'Entre na sua conta para usar cupons.'; return;
  end if;

  return query select c.id, c.code, c.type,
    case c.type
      when 'percent' then least(floor(p_subtotal_cents * c.value / 100.0)::int, coalesce(c.max_discount_cents, 2147483647))
      when 'fixed' then least(c.value, p_subtotal_cents)
      else 0 end,
    c.type = 'free_shipping',
    null::text;
end $$;

-- ---------------------------------------------------------------------
-- Criação de pedido: preço, estoque, cupom e frete calculados AQUI,
-- nunca a partir de valores enviados pelo navegador.
-- Idempotente por p_idempotency_key.
-- ---------------------------------------------------------------------
create or replace function public.create_order(
  p_user_id uuid,
  p_customer jsonb,
  p_address jsonb,
  p_items jsonb,               -- [{ "variant_id": uuid, "quantity": int }]
  p_coupon_code text,
  p_payment_method public.payment_method,
  p_installments int,
  p_idempotency_key text,
  p_expires_minutes int default 60
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_existing uuid;
  v_order_id uuid;
  v_subtotal int := 0;
  v_discount int := 0;
  v_pix_discount int := 0;
  v_shipping int;
  v_item_count int := 0;
  v_line record;
  v_coupon record;
  v_coupon_id uuid;
  v_coupon_code text;
  v_free_ship boolean := false;
  v_ship record;
  v_pay jsonb;
  v_max_inst int;
  v_min_inst int;
  v_cep text := regexp_replace(coalesce(p_address ->> 'cep', ''), '\D', '', 'g');
begin
  select id into v_existing from public.orders where idempotency_key = p_idempotency_key;
  if v_existing is not null then return v_existing; end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'CARRINHO_VAZIO' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'CARRINHO_GRANDE' using errcode = 'P0001';
  end if;
  if length(v_cep) <> 8 then raise exception 'CEP_INVALIDO' using errcode = 'P0001'; end if;

  -- Itens agrupados por variante; trava as linhas em ordem fixa (evita deadlock)
  drop table if exists pg_temp._cart;
  create temp table _cart on commit drop as
    select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'quantity')::int)::int as quantity
    from jsonb_array_elements(p_items) e group by 1;

  if exists (select 1 from _cart where quantity < 1 or quantity > 10) then
    raise exception 'QUANTIDADE_INVALIDA' using errcode = 'P0001';
  end if;

  for v_line in
    select v.*, c.quantity as qty, p.name as product_name, p.active as product_active, b.name as brand_name,
           public.effective_price(v) as unit_price
    from _cart c
    join public.product_variants v on v.id = c.variant_id
    join public.products p on p.id = v.product_id
    left join public.brands b on b.id = p.brand_id
    order by v.id
    for update of v
  loop
    if not v_line.active or not v_line.product_active then
      raise exception 'PRODUTO_INDISPONIVEL:%', v_line.sku using errcode = 'P0001';
    end if;
    if v_line.stock < v_line.qty then
      raise exception 'ESTOQUE_INSUFICIENTE:%', v_line.sku using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_line.unit_price * v_line.qty;
    v_item_count := v_item_count + v_line.qty;
  end loop;

  if (select count(*) from _cart) <> (select count(*) from public.product_variants v join _cart c on c.variant_id = v.id) then
    raise exception 'PRODUTO_INEXISTENTE' using errcode = 'P0001';
  end if;

  -- Cupom
  if nullif(trim(coalesce(p_coupon_code, '')), '') is not null then
    select * into v_coupon from public.evaluate_coupon(p_coupon_code, p_user_id, v_subtotal);
    if v_coupon.error is not null then
      raise exception 'CUPOM:%', v_coupon.error using errcode = 'P0001';
    end if;
    v_discount := v_coupon.discount_cents;
    v_coupon_id := v_coupon.coupon_id;
    v_coupon_code := v_coupon.code;
    v_free_ship := v_coupon.free_shipping;
    -- trava o cupom para não ultrapassar max_uses em compras simultâneas
    perform 1 from public.coupons where id = v_coupon.coupon_id for update;
    if exists (select 1 from public.coupons where id = v_coupon.coupon_id and max_uses is not null and uses >= max_uses) then
      raise exception 'CUPOM:Este cupom atingiu o limite de usos.' using errcode = 'P0001';
    end if;
  end if;

  -- Frete
  select * into v_ship from public.quote_shipping(v_cep, v_subtotal - v_discount, v_item_count) limit 1;
  if v_ship.rule_id is null then raise exception 'SEM_FRETE' using errcode = 'P0001'; end if;
  v_shipping := case when v_free_ship then 0 else v_ship.price_cents end;

  -- Regras de pagamento (configuráveis no painel)
  select value into v_pay from public.settings where key = 'payments';
  v_max_inst := coalesce((v_pay ->> 'max_installments')::int, 1);
  v_min_inst := coalesce((v_pay ->> 'min_installment_cents')::int, 0);
  if p_payment_method = 'pix' then
    if not coalesce((v_pay ->> 'pix_enabled')::boolean, false) then raise exception 'METODO_INDISPONIVEL' using errcode = 'P0001'; end if;
    v_pix_discount := floor((v_subtotal - v_discount) * coalesce((v_pay ->> 'pix_discount_percent')::numeric, 0) / 100)::int;
    p_installments := 1;
  else
    if not coalesce((v_pay ->> 'card_enabled')::boolean, false) then raise exception 'METODO_INDISPONIVEL' using errcode = 'P0001'; end if;
    if p_installments < 1 or p_installments > v_max_inst then raise exception 'PARCELAS_INVALIDAS' using errcode = 'P0001'; end if;
    if p_installments > 1 and (v_subtotal - v_discount + v_shipping) / p_installments < v_min_inst then
      raise exception 'PARCELAS_INVALIDAS' using errcode = 'P0001';
    end if;
  end if;

  insert into public.orders (
    user_id, customer, shipping_address, shipping_rule_id, shipping_name, shipping_days_max,
    subtotal_cents, discount_cents, shipping_cents, total_cents,
    coupon_id, coupon_code, payment_method, installments, idempotency_key, expires_at
  ) values (
    p_user_id, p_customer, p_address || jsonb_build_object('cep', v_cep), v_ship.rule_id, v_ship.name, v_ship.days_max,
    v_subtotal, v_discount + v_pix_discount, v_shipping, v_subtotal - v_discount - v_pix_discount + v_shipping,
    v_coupon_id, v_coupon_code, p_payment_method, p_installments, p_idempotency_key,
    now() + make_interval(mins => p_expires_minutes)
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, variant_id, product_name, brand_name, volume_ml, sku, unit_price_cents, quantity, total_cents)
  select v_order_id, p.id, v.id, p.name, b.name, v.volume_ml, v.sku, public.effective_price(v), c.quantity, public.effective_price(v) * c.quantity
  from _cart c join public.product_variants v on v.id = c.variant_id
  join public.products p on p.id = v.product_id left join public.brands b on b.id = p.brand_id;

  -- Reserva de estoque
  update public.product_variants v set stock = v.stock - c.quantity from _cart c where v.id = c.variant_id;
  insert into public.inventory_movements (variant_id, delta, reason, order_id)
  select variant_id, -quantity, 'order_reserved', v_order_id from _cart;

  if v_coupon_id is not null then
    update public.coupons set uses = uses + 1 where id = v_coupon_id;
    insert into public.coupon_redemptions (coupon_id, user_id, order_id) values (v_coupon_id, p_user_id, v_order_id);
  end if;

  insert into public.order_status_history (order_id, status, note) values (v_order_id, 'pending_payment', 'Pedido criado');
  return v_order_id;
end $$;

-- ---------------------------------------------------------------------
-- Devolve estoque e cupom de um pedido não pago / cancelado (idempotente)
-- ---------------------------------------------------------------------
create or replace function public.release_order_stock(p_order_id uuid, p_reason text default 'order_released')
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.stock_released then return; end if;

  update public.product_variants v set stock = v.stock + i.quantity
  from public.order_items i where i.order_id = p_order_id and i.variant_id = v.id;
  insert into public.inventory_movements (variant_id, delta, reason, order_id)
  select variant_id, quantity, p_reason, p_order_id from public.order_items where order_id = p_order_id and variant_id is not null;

  if o.coupon_id is not null then
    update public.coupons set uses = greatest(uses - 1, 0) where id = o.coupon_id;
    delete from public.coupon_redemptions where order_id = p_order_id;
  end if;
  update public.orders set stock_released = true where id = p_order_id;
end $$;

-- ---------------------------------------------------------------------
-- Transição de status do pedido com histórico (máquina de estados)
-- ---------------------------------------------------------------------
create or replace function public.transition_order(p_order_id uuid, p_to public.order_status, p_note text default null, p_actor uuid default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare o public.orders; v_ok boolean; v_short int;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'PEDIDO_INEXISTENTE' using errcode = 'P0001'; end if;
  if o.status = p_to then return o; end if;

  v_ok := case o.status
    when 'pending_payment' then p_to in ('paid', 'payment_failed', 'canceled')
    when 'payment_failed'  then p_to in ('paid', 'canceled', 'pending_payment')
    when 'paid'            then p_to in ('processing', 'shipped', 'canceled', 'refunded')
    when 'processing'      then p_to in ('shipped', 'canceled', 'refunded')
    when 'shipped'         then p_to in ('delivered', 'refunded')
    when 'delivered'       then p_to in ('refunded')
    when 'canceled'        then p_to in ('paid', 'refunded')   -- pagamento tardio / estorno
    else false end;
  if not v_ok then
    raise exception 'TRANSICAO_INVALIDA:% -> %', o.status, p_to using errcode = 'P0001';
  end if;

  -- Pagamento confirmado após o pedido ter liberado estoque: tenta reservar de novo
  if p_to = 'paid' and o.stock_released then
    select count(*) into v_short from public.order_items i join public.product_variants v on v.id = i.variant_id
      where i.order_id = p_order_id and v.stock < i.quantity;
    if v_short = 0 then
      update public.product_variants v set stock = v.stock - i.quantity
        from public.order_items i where i.order_id = p_order_id and i.variant_id = v.id;
      insert into public.inventory_movements (variant_id, delta, reason, order_id)
        select variant_id, -quantity, 'order_reserved_late', p_order_id from public.order_items where order_id = p_order_id;
      update public.orders set stock_released = false where id = p_order_id;
    else
      p_note := coalesce(p_note || ' — ', '') || 'ATENÇÃO: pagamento recebido após expiração e sem estoque suficiente. Verifique antes de enviar.';
    end if;
  end if;

  update public.orders set
    status = p_to,
    paid_at = case when p_to = 'paid' then now() else paid_at end,
    shipped_at = case when p_to = 'shipped' then now() else shipped_at end,
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end,
    canceled_at = case when p_to = 'canceled' then now() else canceled_at end
  where id = p_order_id returning * into o;

  insert into public.order_status_history (order_id, status, note, actor_id) values (p_order_id, p_to, p_note, p_actor);

  if p_to in ('canceled', 'payment_failed', 'refunded') and o.paid_at is null then
    perform public.release_order_stock(p_order_id);
  elsif p_to in ('canceled', 'refunded') and o.shipped_at is null then
    perform public.release_order_stock(p_order_id, 'order_refunded');
  end if;
  return o;
end $$;

-- Expira pedidos aguardando pagamento (chamado pelo cron)
create or replace function public.expire_pending_orders()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.orders
    where status in ('pending_payment', 'payment_failed') and expires_at < now() - interval '10 minutes'
    for update skip locked
  loop
    perform public.transition_order(r.id, 'canceled', 'Pagamento não identificado no prazo');
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- Ajuste manual de estoque pelo painel (com registro)
-- ---------------------------------------------------------------------
create or replace function public.admin_adjust_stock(p_variant_id uuid, p_delta int, p_note text)
returns int language plpgsql security definer set search_path = public as $$
declare v_stock int;
begin
  if not public.is_admin('operator') then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  update public.product_variants set stock = stock + p_delta where id = p_variant_id returning stock into v_stock;
  if v_stock is null then raise exception 'VARIANTE_INEXISTENTE' using errcode = 'P0001'; end if;
  insert into public.inventory_movements (variant_id, delta, reason, actor_id, note)
  values (p_variant_id, p_delta, case when p_delta > 0 then 'restock' else 'manual_adjust' end, auth.uid(), p_note);
  return v_stock;
exception when check_violation then
  raise exception 'ESTOQUE_NEGATIVO' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------
-- Dashboard financeiro
-- ---------------------------------------------------------------------
create or replace function public.admin_dashboard(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not public.is_admin('viewer') then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;

  with approved as (
    select * from public.orders
    where paid_at between p_from and p_to and status in ('paid', 'processing', 'shipped', 'delivered')
  )
  select jsonb_build_object(
    'revenue_cents', coalesce((select sum(total_cents) from approved), 0),
    'orders_approved', (select count(*) from approved),
    'avg_ticket_cents', coalesce((select round(avg(total_cents)) from approved), 0),
    'orders_pending', (select count(*) from public.orders where created_at between p_from and p_to and status = 'pending_payment'),
    'orders_canceled', (select count(*) from public.orders where created_at between p_from and p_to and status in ('canceled', 'payment_failed')),
    'orders_refunded', (select count(*) from public.orders where created_at between p_from and p_to and status = 'refunded'),
    'items_sold', coalesce((select sum(i.quantity) from public.order_items i join approved a on a.id = i.order_id), 0),
    'revenue_today_cents', coalesce((select sum(total_cents) from public.orders where paid_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' and status in ('paid','processing','shipped','delivered')), 0),
    'revenue_week_cents', coalesce((select sum(total_cents) from public.orders where paid_at >= now() - interval '7 days' and status in ('paid','processing','shipped','delivered')), 0),
    'revenue_month_cents', coalesce((select sum(total_cents) from public.orders where paid_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' and status in ('paid','processing','shipped','delivered')), 0),
    'by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'revenue_cents', coalesce(s.rev, 0), 'orders', coalesce(s.n, 0)) order by d)
      from generate_series(date_trunc('day', p_from), date_trunc('day', p_to), interval '1 day') d
      left join (
        select date_trunc('day', paid_at at time zone 'America/Sao_Paulo') as day, sum(total_cents) rev, count(*) n
        from approved group by 1
      ) s on s.day = d
    ), '[]'::jsonb),
    'by_method', coalesce((select jsonb_object_agg(payment_method, n) from (select payment_method, count(*) n from approved group by 1) x), '{}'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(t) from (
        select i.product_name as name, i.volume_ml, sum(i.quantity) as qty, sum(i.total_cents) as revenue_cents
        from public.order_items i join approved a on a.id = i.order_id
        group by 1, 2 order by qty desc limit 10
      ) t), '[]'::jsonb),
    'low_stock', coalesce((
      select jsonb_agg(t) from (
        select v.id, p.name, v.volume_ml, v.sku, v.stock, v.low_stock_threshold
        from public.product_variants v join public.products p on p.id = v.product_id
        where v.active and v.stock <= v.low_stock_threshold order by v.stock asc limit 20
      ) t), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- ---------------------------------------------------------------------
-- Auditoria automática das tabelas administrativas
-- ---------------------------------------------------------------------
create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  v_id := coalesce(
    to_jsonb(coalesce(new, old)) ->> 'id',
    to_jsonb(coalesce(new, old)) ->> 'key',
    to_jsonb(coalesce(new, old)) ->> 'user_id');
  insert into public.audit_logs (actor_id, action, entity, entity_id, old_data, new_data)
  values (auth.uid(), lower(tg_op), tg_table_name, v_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['products', 'product_variants', 'product_images', 'brands', 'categories',
    'olfactory_families', 'coupons', 'banners', 'settings', 'shipping_rules', 'admin_users', 'refunds', 'order_notes']
  loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_trigger()', t);
  end loop;
end $$;

-- Pedidos: audita apenas alterações de status e rastreio
create or replace function public.audit_orders_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or new.tracking_code is distinct from old.tracking_code then
    insert into public.audit_logs (actor_id, action, entity, entity_id, old_data, new_data)
    values (auth.uid(), 'update', 'orders', new.id::text,
      jsonb_build_object('status', old.status, 'tracking_code', old.tracking_code),
      jsonb_build_object('status', new.status, 'tracking_code', new.tracking_code));
  end if;
  return new;
end $$;
create trigger audit_orders after update on public.orders for each row execute function public.audit_orders_trigger();

-- Funções sensíveis: somente o backend (service_role)
revoke execute on function public.create_order(uuid, jsonb, jsonb, jsonb, text, public.payment_method, int, text, int) from public, anon, authenticated;
revoke execute on function public.release_order_stock(uuid, text) from public, anon, authenticated;
revoke execute on function public.transition_order(uuid, public.order_status, text, uuid) from public, anon, authenticated;
revoke execute on function public.expire_pending_orders() from public, anon, authenticated;
revoke execute on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
revoke execute on function public.evaluate_coupon(text, uuid, int) from public, anon, authenticated;
grant execute on function public.create_order(uuid, jsonb, jsonb, jsonb, text, public.payment_method, int, text, int) to service_role;
grant execute on function public.release_order_stock(uuid, text) to service_role;
grant execute on function public.transition_order(uuid, public.order_status, text, uuid) to service_role;
grant execute on function public.expire_pending_orders() to service_role;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;
grant execute on function public.evaluate_coupon(text, uuid, int) to service_role;
-- quote_shipping, admin_adjust_stock, admin_dashboard e is_admin ficam disponíveis a usuários
-- autenticados/anon: as duas admin_* validam is_admin() internamente.
