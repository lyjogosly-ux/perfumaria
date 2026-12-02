-- Ajustes apontados pelo Security Advisor do Supabase
alter function public.effective_price(public.product_variants) set search_path = public;
alter function public.admin_role_rank(public.admin_role) set search_path = public;
alter function public.join_text(text[]) set search_path = public;
alter function public.set_updated_at() set search_path = public;

-- Funções de gatilho não devem ser chamadas pela API
revoke execute on function public.audit_trigger() from public, anon, authenticated;
revoke execute on function public.audit_orders_trigger() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Funções administrativas: só usuários logados (e elas ainda exigem is_admin com MFA)
revoke execute on function public.admin_adjust_stock(uuid, int, text) from public, anon;
revoke execute on function public.admin_dashboard(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_adjust_stock(uuid, int, text) to authenticated;
grant execute on function public.admin_dashboard(timestamptz, timestamptz) to authenticated;

-- is_admin (usada pelas políticas RLS) e quote_shipping (simulação de frete) são públicas de propósito.
-- rate_limits sem políticas de propósito: acesso apenas pelo backend (service_role).
