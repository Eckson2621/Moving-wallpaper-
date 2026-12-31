create table if not exists public.super_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  actor_email text,
  action text not null,
  target_type text not null,
  target_id text,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists super_admin_audit_logs_created_idx on public.super_admin_audit_logs(created_at desc);
create index if not exists super_admin_audit_logs_target_idx on public.super_admin_audit_logs(target_type,target_id,created_at desc);
alter table public.super_admin_audit_logs enable row level security;
revoke all on public.super_admin_audit_logs from anon, authenticated;
grant all on public.super_admin_audit_logs to service_role;

create or replace function public.capture_super_admin_audit()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare before_row jsonb; after_row jsonb; target text;
begin
  if TG_OP <> 'INSERT' then before_row := to_jsonb(OLD); end if;
  if TG_OP <> 'DELETE' then after_row := to_jsonb(NEW); end if;
  target := coalesce(after_row->>'id', after_row->>'user_id', before_row->>'id', before_row->>'user_id');
  insert into public.super_admin_audit_logs(actor_user_id, action, target_type, target_id, before_data, after_data, metadata)
  values (nullif(current_setting('request.jwt.claim.sub', true), '')::uuid,
          lower(TG_OP) || ':' || TG_TABLE_NAME, TG_TABLE_NAME, target, before_row, after_row,
          jsonb_build_object('source','database_trigger'));
  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;
drop trigger if exists audit_subscriptions_changes on public.subscriptions;
create trigger audit_subscriptions_changes after update or delete on public.subscriptions for each row execute function public.capture_super_admin_audit();
drop trigger if exists audit_payment_records_changes on public.payment_records;
create trigger audit_payment_records_changes after update or delete on public.payment_records for each row execute function public.capture_super_admin_audit();
drop trigger if exists audit_admin_roles_changes on public.admin_roles;
create trigger audit_admin_roles_changes after insert or update or delete on public.admin_roles for each row execute function public.capture_super_admin_audit();
drop trigger if exists audit_wallpapers_changes on public.wallpapers;
create trigger audit_wallpapers_changes after update or delete on public.wallpapers for each row execute function public.capture_super_admin_audit();
insert into public.app_settings(key,value) values ('trial_days','7'::jsonb) on conflict (key) do nothing;
