-- Convites administrativos: quem se cadastrar com um e-mail convidado
-- tem o e-mail confirmado e recebe o perfil definido automaticamente.
create table if not exists public.admin_invites (
  email text primary key check (email = lower(email)),
  role public.admin_role not null default 'operator',
  created_at timestamptz not null default now()
);
alter table public.admin_invites enable row level security;
alter table public.admin_invites force row level security;
create policy admin_invites_owner on public.admin_invites for all using (public.is_admin('owner')) with check (public.is_admin('owner'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role public.admin_role;
begin
  insert into public.profiles (id, full_name, phone, marketing_consent, terms_accepted_at)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    coalesce((new.raw_user_meta_data ->> 'marketing_consent')::boolean, false),
    case when (new.raw_user_meta_data ->> 'terms_accepted')::boolean then now() end
  ) on conflict (id) do nothing;

  select role into v_role from public.admin_invites where email = lower(new.email);
  if v_role is not null then
    update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = new.id;
    insert into public.admin_users (user_id, role) values (new.id, v_role) on conflict (user_id) do update set role = excluded.role, active = true;
    delete from public.admin_invites where email = lower(new.email);
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
