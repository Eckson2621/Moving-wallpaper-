-- MAMU manual payments, finance review and payment settings.
insert into public.app_settings(key,value) values
('payment_instructions','{"enabled":false,"provider":"Mobile Money","recipient_name":"","recipient_number":"","instructions":"Malipo bado hayajawashwa. Msimamizi ataweka taarifa za kupokea malipo."}'::jsonb)
on conflict (key) do nothing;
drop policy if exists "admins manage app settings" on public.app_settings;
create policy "admins manage app settings" on public.app_settings for all to authenticated
using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())))
with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid())));
drop policy if exists "finance admins manage subscriptions" on public.subscriptions;
create policy "finance admins manage subscriptions" on public.subscriptions for all to authenticated
using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')))
with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')));
drop policy if exists "finance admins manage payment records" on public.payment_records;
create policy "finance admins manage payment records" on public.payment_records for all to authenticated
using (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')))
with check (exists (select 1 from public.admin_roles ar where ar.user_id=(select auth.uid()) and ar.role in ('super_admin','finance_admin')));
create unique index if not exists payment_records_provider_reference_unique
on public.payment_records(provider_reference) where provider_reference is not null and provider_reference <> '';
create or replace function public.create_mamu_payment_request(p_user_id uuid,p_plan_code text,p_payer_phone text,p_provider_reference text)
returns table(payment_id uuid,subscription_id uuid,amount_tzs integer)
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_prices jsonb;v_instructions jsonb;v_amount integer;v_subscription_id uuid;v_payment_id uuid;
begin
 if p_user_id is null then raise exception 'user_required'; end if;
 if p_plan_code not in ('monthly','yearly') then raise exception 'invalid_plan'; end if;
 if coalesce(p_payer_phone,'') !~ '^[+]?[0-9]{9,15}$' then raise exception 'invalid_phone'; end if;
 if length(trim(coalesce(p_provider_reference,'')))<5 or length(trim(p_provider_reference))>100 then raise exception 'invalid_payment_reference'; end if;
 select value into v_prices from public.app_settings where key='subscription_prices';
 select value into v_instructions from public.app_settings where key='payment_instructions';
 if coalesce((v_instructions->>'enabled')::boolean,false) is not true then raise exception 'payments_not_enabled'; end if;
 v_amount := (v_prices->>p_plan_code)::integer;
 if v_amount not in (5000,50000) then raise exception 'invalid_plan_price'; end if;
 insert into public.subscriptions(user_id,plan_code,amount_tzs,status) values(p_user_id,p_plan_code,v_amount,'pending') returning id into v_subscription_id;
 insert into public.payment_records(user_id,subscription_id,amount_tzs,currency,provider,provider_reference,payer_phone,status) values(p_user_id,v_subscription_id,v_amount,'TZS','manual',trim(p_provider_reference),trim(p_payer_phone),'pending') returning id into v_payment_id;
 return query select v_payment_id,v_subscription_id,v_amount;
end; $$;
create or replace function public.review_mamu_payment(p_payment_id uuid,p_decision text,p_reviewer uuid,p_review_note text default null)
returns table(payment_id uuid,subscription_id uuid,status text,subscription_ends_at timestamptz)
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_payment public.payment_records%rowtype;v_subscription public.subscriptions%rowtype;v_start timestamptz;v_end timestamptz;
begin
 if p_decision not in ('confirm','reject') then raise exception 'invalid_decision'; end if;
 if p_reviewer is null then raise exception 'reviewer_required'; end if;
 select * into v_payment from public.payment_records where id=p_payment_id for update;
 if not found then raise exception 'payment_not_found'; end if;
 if v_payment.status<>'pending' then raise exception 'payment_already_reviewed'; end if;
 select * into v_subscription from public.subscriptions where id=v_payment.subscription_id for update;
 if not found then raise exception 'subscription_not_found'; end if;
 if p_decision='confirm' then
  select greatest(now(),coalesce(max(s.ends_at),now())) into v_start from public.subscriptions s where s.user_id=v_subscription.user_id and s.status='active' and s.ends_at>now();
  v_end:=v_start+case when v_subscription.plan_code='monthly' then interval '30 days' else interval '365 days' end;
  update public.subscriptions set status='active',starts_at=v_start,ends_at=v_end where id=v_subscription.id;
  update public.payment_records set status='confirmed',reviewed_at=now(),reviewed_by=p_reviewer,review_note=p_review_note where id=v_payment.id;
  return query select v_payment.id,v_subscription.id,'confirmed'::text,v_end;
 else
  update public.subscriptions set status='rejected' where id=v_subscription.id;
  update public.payment_records set status='rejected',reviewed_at=now(),reviewed_by=p_reviewer,review_note=p_review_note where id=v_payment.id;
  return query select v_payment.id,v_subscription.id,'rejected'::text,null::timestamptz;
 end if;
end; $$;
revoke all on function public.create_mamu_payment_request(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.create_mamu_payment_request(uuid,text,text,text) to service_role;
revoke all on function public.review_mamu_payment(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.review_mamu_payment(uuid,text,uuid,text) to service_role;
