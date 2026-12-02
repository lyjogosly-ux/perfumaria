-- =====================================================================
-- Row Level Security
-- Regra geral: catálogo público só leitura (itens ativos); dados de
-- cliente apenas do próprio dono; escrita administrativa exige admin
-- com MFA (is_admin verifica aal2). Pedidos/pagamentos só são escritos
-- pelo backend com service_role (que ignora RLS).
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array['admin_users','profiles','addresses','brands','categories','olfactory_families',
    'products','product_variants','product_images','inventory_movements','favorites','coupons','banners','order_notes',
    'settings','shipping_rules','orders','order_items','order_status_history','coupon_redemptions',
    'payments','refunds','webhook_events','audit_logs','rate_limits','privacy_requests','contact_messages']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- ---------- admin_users ----------
create policy admin_users_self_read on public.admin_users for select
  using (user_id = auth.uid() or public.is_admin('viewer'));
create policy admin_users_owner_write on public.admin_users for all
  using (public.is_admin('owner')) with check (public.is_admin('owner'));

-- ---------- profiles / addresses / favorites ----------
create policy profiles_own on public.profiles for select using (id = auth.uid() or public.is_admin('viewer'));
create policy profiles_own_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy addresses_own on public.addresses for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy addresses_admin_read on public.addresses for select using (public.is_admin('viewer'));

create policy favorites_own on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- catálogo ----------
create policy brands_public on public.brands for select using (active or public.is_admin('viewer'));
create policy brands_admin on public.brands for all using (public.is_admin('manager')) with check (public.is_admin('manager'));

create policy categories_public on public.categories for select using (active or public.is_admin('viewer'));
create policy categories_admin on public.categories for all using (public.is_admin('manager')) with check (public.is_admin('manager'));

create policy families_public on public.olfactory_families for select using (true);
create policy families_admin on public.olfactory_families for all using (public.is_admin('manager')) with check (public.is_admin('manager'));

create policy products_public on public.products for select using (active or public.is_admin('viewer'));
create policy products_admin on public.products for all using (public.is_admin('operator')) with check (public.is_admin('operator'));

create policy variants_public on public.product_variants for select using (
  public.is_admin('viewer') or (active and exists (select 1 from public.products p where p.id = product_id and p.active)));
create policy variants_admin on public.product_variants for all using (public.is_admin('operator')) with check (public.is_admin('operator'));

create policy images_public on public.product_images for select using (
  public.is_admin('viewer') or exists (select 1 from public.products p where p.id = product_id and p.active));
create policy images_admin on public.product_images for all using (public.is_admin('operator')) with check (public.is_admin('operator'));

create policy inventory_admin on public.inventory_movements for select using (public.is_admin('viewer'));

-- ---------- marketing / conteúdo ----------
-- Cupons NÃO são listáveis publicamente (validação via backend)
create policy coupons_admin on public.coupons for all using (public.is_admin('manager')) with check (public.is_admin('manager'));
create policy coupons_admin_read on public.coupons for select using (public.is_admin('viewer'));

create policy banners_public on public.banners for select using (
  public.is_admin('viewer') or (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())));
create policy banners_admin on public.banners for all using (public.is_admin('operator')) with check (public.is_admin('operator'));

create policy settings_public on public.settings for select using (is_public or public.is_admin('viewer'));
create policy settings_admin on public.settings for all using (public.is_admin('owner')) with check (public.is_admin('owner'));

create policy shipping_public on public.shipping_rules for select using (active or public.is_admin('viewer'));
create policy shipping_admin on public.shipping_rules for all using (public.is_admin('manager')) with check (public.is_admin('manager'));

-- ---------- pedidos (somente leitura para o cliente) ----------
create policy orders_own on public.orders for select using (user_id = auth.uid() or public.is_admin('viewer'));
create policy orders_admin_update on public.orders for update using (public.is_admin('operator')) with check (public.is_admin('operator'));

create policy order_items_own on public.order_items for select using (
  public.is_admin('viewer') or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy order_history_own on public.order_status_history for select using (
  public.is_admin('viewer') or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy coupon_redemptions_admin on public.coupon_redemptions for select using (public.is_admin('viewer'));

-- Pagamentos: cliente vê os próprios (para exibir QR Pix); nunca dados de cartão completos (não existem no banco)
create policy payments_own on public.payments for select using (
  public.is_admin('viewer') or exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy refunds_admin on public.refunds for select using (public.is_admin('viewer'));

-- ---------- operacional ----------
create policy webhook_admin on public.webhook_events for select using (public.is_admin('manager'));
create policy audit_admin on public.audit_logs for select using (public.is_admin('manager'));
-- rate_limits: sem políticas => apenas service_role

create policy privacy_own_insert on public.privacy_requests for insert with check (user_id = auth.uid());
create policy privacy_own_read on public.privacy_requests for select using (user_id = auth.uid() or public.is_admin('manager'));
create policy privacy_admin_update on public.privacy_requests for update using (public.is_admin('manager'));

create policy contact_admin on public.contact_messages for select using (public.is_admin('operator'));
create policy contact_admin_update on public.contact_messages for update using (public.is_admin('operator'));
-- inserção de contato é feita pelo backend (com rate limit)

-- Impede que um cliente altere colunas sensíveis do próprio perfil via API direta
revoke update on public.profiles from authenticated;
grant update (full_name, cpf, phone, birth_date, marketing_consent) on public.profiles to authenticated;

create policy order_notes_admin on public.order_notes for all using (public.is_admin('operator')) with check (public.is_admin('operator'));
create policy order_notes_admin_read on public.order_notes for select using (public.is_admin('viewer'));

-- Admin só altera rastreio diretamente; status passa por transition_order (backend)
revoke update on public.orders from authenticated;
grant update (tracking_code, carrier) on public.orders to authenticated;

-- Pagamentos: o resposta bruta do gateway (raw) e chaves internas não são expostas pela API
revoke select on public.payments from anon, authenticated;
grant select (id, order_id, provider, environment, provider_order_id, provider_charge_id, method, status, amount_cents,
  refunded_cents, installments, pix_qr_code, pix_qr_code_url, pix_expires_at, card_brand, card_last4,
  acquirer_message, failure_reason, created_at, updated_at) on public.payments to authenticated;
