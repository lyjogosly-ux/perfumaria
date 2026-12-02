-- =====================================================================
-- Storage (fotos de produtos e banners) e dados iniciais
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('banners', 'banners', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "imagens públicas" on storage.objects for select
  using (bucket_id in ('products', 'banners'));
create policy "admin envia imagens" on storage.objects for insert
  with check (bucket_id in ('products', 'banners') and public.is_admin('operator'));
create policy "admin altera imagens" on storage.objects for update
  using (bucket_id in ('products', 'banners') and public.is_admin('operator'));
create policy "admin remove imagens" on storage.objects for delete
  using (bucket_id in ('products', 'banners') and public.is_admin('operator'));

-- ---------------------------------------------------------------------
-- Configurações iniciais. Dados cadastrais ficam vazios até você
-- confirmá-los no painel (/admin/configuracoes) — nada é inventado.
-- ---------------------------------------------------------------------
insert into public.settings (key, value, is_public) values
  ('company', jsonb_build_object(
      'cnpj', '62.381.796/0001-27',
      'legal_name', null,
      'trade_name', null,
      'address', null,
      'email', null,
      'phone', null,
      'business_hours', null
   ), true),
  ('store', jsonb_build_object(
      'name', 'Perfumaria',
      'tagline', null,
      'instagram', null
   ), true),
  ('whatsapp', jsonb_build_object(
      'number', null,
      'default_message', 'Olá! Gostaria de ajuda para escolher um perfume.'
   ), true),
  ('payments', jsonb_build_object(
      'pix_enabled', true,
      'card_enabled', true,
      'pix_discount_percent', 0,
      'pix_expires_minutes', 30,
      'max_installments', 6,
      'min_installment_cents', 5000,
      'statement_descriptor', null
   ), true)
on conflict (key) do nothing;

insert into public.olfactory_families (name, slug, sort) values
  ('Amadeirado', 'amadeirado', 1),
  ('Floral', 'floral', 2),
  ('Oriental / Ambarado', 'oriental', 3),
  ('Cítrico', 'citrico', 4),
  ('Aromático / Fougère', 'aromatico', 5),
  ('Chipre', 'chipre', 6),
  ('Gourmand', 'gourmand', 7),
  ('Aquático', 'aquatico', 8),
  ('Oud', 'oud', 9),
  ('Couro', 'couro', 10)
on conflict do nothing;

insert into public.categories (name, slug, sort) values
  ('Perfumes', 'perfumes', 1),
  ('Kits e presentes', 'kits', 2),
  ('Decants e miniaturas', 'miniaturas', 3)
on conflict do nothing;
