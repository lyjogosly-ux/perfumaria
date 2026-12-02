-- =====================================================================
-- Perfumaria — schema principal
-- Valores monetários sempre em centavos (integer), moeda BRL.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.gender as enum ('masculino', 'feminino', 'unissex');
create type public.origin as enum ('importado', 'arabe', 'nacional');
create type public.admin_role as enum ('owner', 'manager', 'operator', 'viewer');
create type public.order_status as enum (
  'pending_payment', 'paid', 'processing', 'shipped', 'delivered',
  'canceled', 'refunded', 'payment_failed'
);
create type public.payment_status as enum (
  'pending', 'authorized', 'paid', 'failed', 'canceled', 'refunded',
  'partially_refunded', 'chargedback'
);
create type public.payment_method as enum ('pix', 'credit_card');
create type public.coupon_type as enum ('percent', 'fixed', 'free_shipping');

-- unaccent imutável para índices/colunas geradas
create or replace function public.f_unaccent(text)
returns text language sql immutable parallel safe strict
set search_path = public, extensions
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

create or replace function public.join_text(text[])
returns text language sql immutable parallel safe
as $$ select coalesce(array_to_string($1, ' '), '') $$;

-- updated_at automático
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- Administração e permissões
-- ---------------------------------------------------------------------
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.admin_role not null default 'operator',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

-- Hierarquia: owner > manager > operator > viewer
create or replace function public.admin_role_rank(r public.admin_role)
returns int language sql immutable as $$
  select case r when 'owner' then 4 when 'manager' then 3 when 'operator' then 2 else 1 end
$$;

-- Exige papel mínimo E sessão com MFA (aal2). Usado nas políticas RLS.
create or replace function public.is_admin(min_role public.admin_role default 'viewer')
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid()
      and a.active
      and public.admin_role_rank(a.role) >= public.admin_role_rank(min_role)
  )
  and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  cpf text,
  phone text,
  birth_date date,
  marketing_consent boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente ao cadastrar
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, marketing_consent, terms_accepted_at)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    coalesce((new.raw_user_meta_data ->> 'marketing_consent')::boolean, false),
    case when (new.raw_user_meta_data ->> 'terms_accepted')::boolean then now() end
  ) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Casa',
  recipient text not null,
  cep text not null check (cep ~ '^\d{8}$'),
  street text not null,
  number text not null,
  complement text,
  district text not null,
  city text not null,
  state char(2) not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.addresses(user_id);

-- ---------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  origin public.origin,
  description text,
  logo_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  parent_id uuid references public.categories(id) on delete set null,
  sort int not null default 0,
  active boolean not null default true
);

create table public.olfactory_families (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  sort int not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  brand_id uuid references public.brands(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  family_id uuid references public.olfactory_families(id) on delete set null,
  gender public.gender not null,
  origin public.origin not null,
  concentration text,              -- Parfum, EDP, EDT, EDC, Extrait...
  short_description text,
  description text,
  top_notes text[] not null default '{}',
  heart_notes text[] not null default '{}',
  base_notes text[] not null default '{}',
  perfumer text,
  launch_year int,
  active boolean not null default false,
  featured boolean not null default false,
  seo_title text,
  seo_description text,
  search tsvector generated always as (
    setweight(to_tsvector('portuguese'::regconfig, public.f_unaccent(coalesce(name, ''))), 'A') ||
    setweight(to_tsvector('portuguese'::regconfig, public.f_unaccent(coalesce(concentration, ''))), 'B') ||
    setweight(to_tsvector('portuguese'::regconfig, public.f_unaccent(
      public.join_text(top_notes || heart_notes || base_notes))), 'B') ||
    setweight(to_tsvector('portuguese'::regconfig, public.f_unaccent(coalesce(short_description, ''))), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_search_idx on public.products using gin (search);
create index products_name_trgm on public.products using gin (public.f_unaccent(lower(name)) extensions.gin_trgm_ops);
create index on public.products(brand_id);
create index on public.products(family_id);
create index on public.products(active, gender, origin);
create trigger products_updated before update on public.products
  for each row execute function public.set_updated_at();

-- Cada volume é uma variante com preço e estoque próprios
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  volume_ml int not null check (volume_ml > 0),
  sku text not null unique,
  ean text,
  price_cents int not null check (price_cents > 0),
  promo_price_cents int check (promo_price_cents is null or promo_price_cents > 0),
  promo_ends_at timestamptz,
  stock int not null default 0 check (stock >= 0),
  low_stock_threshold int not null default 3,
  weight_g int not null default 400,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, volume_ml),
  constraint promo_lower check (promo_price_cents is null or promo_price_cents < price_cents)
);
create index on public.product_variants(product_id);
create trigger variants_updated before update on public.product_variants
  for each row execute function public.set_updated_at();

-- Preço efetivo (respeita fim da promoção)
create or replace function public.effective_price(v public.product_variants)
returns int language sql stable as $$
  select case
    when v.promo_price_cents is not null and (v.promo_ends_at is null or v.promo_ends_at > now())
      then v.promo_price_cents
    else v.price_cents end
$$;

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,
  alt text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.product_images(product_id, sort);

create table public.inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  delta int not null,
  reason text not null,  -- order_reserved, order_released, manual_adjust, restock
  order_id uuid,
  actor_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index on public.inventory_movements(variant_id, created_at desc);

create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------
-- Marketing e conteúdo
-- ---------------------------------------------------------------------
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  description text,
  type public.coupon_type not null,
  value int not null default 0 check (value >= 0), -- percent: 1..100 | fixed: centavos
  min_order_cents int not null default 0,
  max_discount_cents int,
  max_uses int,
  uses int not null default 0,
  per_customer_limit int not null default 1,
  first_purchase_only boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint percent_range check (type <> 'percent' or value between 1 and 100)
);

create table public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null default 'hero' check (placement in ('hero', 'faixa', 'vitrine')),
  title text not null,
  subtitle text,
  cta_label text,
  cta_url text check (cta_url is null or cta_url ~ '^(/|https://)'),
  image_path text,
  image_mobile_path text,
  sort int not null default 0,
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

-- Configurações chave/valor. is_public = legível pela loja sem login.
create table public.settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- ---------------------------------------------------------------------
-- Frete (tabela própria por faixa de CEP)
-- ---------------------------------------------------------------------
create table public.shipping_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,                  -- ex.: "Expresso — Capital SP"
  cep_start text not null check (cep_start ~ '^\d{8}$'),
  cep_end text not null check (cep_end ~ '^\d{8}$'),
  price_cents int not null check (price_cents >= 0),
  price_per_extra_item_cents int not null default 0,
  free_above_cents int,
  days_min int not null default 1,
  days_max int not null default 5,
  active boolean not null default true,
  sort int not null default 0,
  check (cep_start <= cep_end)
);

-- ---------------------------------------------------------------------
-- Pedidos e pagamentos
-- ---------------------------------------------------------------------
create sequence public.order_number_seq start 10001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('public.order_number_seq'),
  user_id uuid references auth.users(id) on delete set null,
  status public.order_status not null default 'pending_payment',
  customer jsonb not null,           -- snapshot: nome, email, cpf, telefone
  shipping_address jsonb not null,   -- snapshot do endereço
  shipping_rule_id uuid references public.shipping_rules(id),
  shipping_name text,
  shipping_days_max int,
  subtotal_cents int not null,
  discount_cents int not null default 0,
  shipping_cents int not null default 0,
  total_cents int not null check (total_cents >= 0),
  coupon_id uuid references public.coupons(id),
  coupon_code text,
  payment_method public.payment_method not null,
  installments int not null default 1 check (installments between 1 and 12),
  tracking_code text,
  carrier text,
  idempotency_key text not null unique,
  stock_released boolean not null default false,
  expires_at timestamptz,
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders(user_id, created_at desc);
create index on public.orders(status, created_at desc);
create trigger orders_updated before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  brand_name text,
  volume_ml int not null,
  sku text not null,
  unit_price_cents int not null,
  quantity int not null check (quantity > 0),
  total_cents int not null
);
create index on public.order_items(order_id);

-- Observações internas (somente painel; o cliente não tem acesso)
create table public.order_notes (
  order_id uuid primary key references public.orders(id) on delete cascade,
  notes text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index on public.order_status_history(order_id, created_at);

create table public.coupon_redemptions (
  id bigint generated always as identity primary key,
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null default 'stone',
  environment text not null check (environment in ('sandbox', 'production')),
  provider_order_id text,
  provider_charge_id text,
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  amount_cents int not null,
  refunded_cents int not null default 0,
  installments int not null default 1,
  pix_qr_code text,
  pix_qr_code_url text,
  pix_expires_at timestamptz,
  card_brand text,
  card_last4 text,
  acquirer_message text,
  acquirer_return_code text,
  failure_reason text,
  idempotency_key text not null unique,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments(order_id);
create unique index payments_provider_charge on public.payments(provider, provider_charge_id)
  where provider_charge_id is not null;
create index payments_provider_order on public.payments(provider, provider_order_id);
create trigger payments_updated before update on public.payments
  for each row execute function public.set_updated_at();

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'requested' check (status in ('requested', 'succeeded', 'failed')),
  reason text,
  requested_by uuid,
  provider_response jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Webhooks, auditoria, rate limit, LGPD
-- ---------------------------------------------------------------------
create table public.webhook_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb not null,
  auth_valid boolean not null,
  processed_at timestamptz,
  error text,
  attempts int not null default 0,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  old_data jsonb,
  new_data jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index on public.audit_logs(created_at desc);
create index on public.audit_logs(entity, entity_id);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count int not null
);

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  type text not null check (type in ('access', 'deletion', 'correction', 'revoke_consent')),
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  details text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text not null,
  message text not null,
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
