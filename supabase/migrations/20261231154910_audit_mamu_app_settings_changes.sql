create or replace function public.capture_super_admin_audit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare before_row jsonb; after_row jsonb; target text;
begin
 if TG_OP <> 'INSERT' then before_row := to_jsonb(OLD); end if;
 if TG_OP <> 'DELETE' then after_row := to_jsonb(NEW); end if;
 target := coalesce(after_row->>'id',after_row->>'user_id',after_row->>'key',before_row->>'id',before_row->>'user_id',before_row->>'key');
 insert into public.super_admin_audit_logs(actor_user_id,action,target_type,target_id,before_data,after_data,metadata)
 values(nullif(current_setting('request.jwt.claim.sub',true),'')::uuid,
        lower(TG_OP)||':'||TG_TABLE_NAME,TG_TABLE_NAME,target,before_row,after_row,
        jsonb_build_object('source','database_trigger'));
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end;
$$;
revoke all on function public.capture_super_admin_audit() from public,anon,authenticated;
drop trigger if exists audit_app_settings_changes on public.app_settings;
create trigger audit_app_settings_changes after insert or update or delete on public.app_settings
for each row execute function public.capture_super_admin_audit();
