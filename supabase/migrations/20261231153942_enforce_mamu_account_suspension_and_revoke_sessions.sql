create table if not exists public.account_restrictions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 is_suspended boolean not null default false,
 reason text,
 updated_by uuid,
 updated_at timestamptz not null default now()
);
alter table public.account_restrictions enable row level security;
revoke all on public.account_restrictions from anon, authenticated;
grant all on public.account_restrictions to service_role;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
create or replace function private.is_account_active()
returns boolean language sql stable security definer set search_path = ''
as $$
 select case when (select auth.uid()) is null then true
 else not exists(select 1 from public.account_restrictions r where r.user_id=(select auth.uid()) and r.is_suspended) end;
$$;
revoke all on function private.is_account_active() from public;
grant execute on function private.is_account_active() to anon, authenticated;

create or replace function public.revoke_user_sessions(p_user_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare removed integer;
begin
 delete from auth.sessions where user_id=p_user_id;
 get diagnostics removed = row_count;
 return removed;
end;
$$;
revoke all on function public.revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid) to service_role;

drop policy if exists "users can read own device profile" on public.device_profiles;
create policy "active users can read own device profile" on public.device_profiles for select to authenticated
using ((select auth.uid())=user_id and private.is_account_active());
drop policy if exists "Users create own context preferences" on public.user_context_preferences;
drop policy if exists "Users read own context preferences" on public.user_context_preferences;
drop policy if exists "Users update own context preferences" on public.user_context_preferences;
create policy "active users create own context preferences" on public.user_context_preferences for insert to authenticated
with check ((select auth.uid())=user_id and private.is_account_active());
create policy "active users read own context preferences" on public.user_context_preferences for select to authenticated
using ((select auth.uid())=user_id and private.is_account_active());
create policy "active users update own context preferences" on public.user_context_preferences for update to authenticated
using ((select auth.uid())=user_id and private.is_account_active())
with check ((select auth.uid())=user_id and private.is_account_active());
drop policy if exists "users and super admins read subscriptions" on public.subscriptions;
create policy "active users and super admins read subscriptions" on public.subscriptions for select to authenticated
using (((user_id=(select auth.uid())) and private.is_account_active()) or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role='super_admin'));
drop policy if exists "users and finance admins read payment records" on public.payment_records;
create policy "active users and finance admins read payment records" on public.payment_records for select to authenticated
using (((user_id=(select auth.uid())) and private.is_account_active()) or exists(select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')));
drop policy if exists "MAMU active account access" on storage.objects;
create policy "MAMU active account access" on storage.objects as restrictive for select to anon, authenticated using (private.is_account_active());
