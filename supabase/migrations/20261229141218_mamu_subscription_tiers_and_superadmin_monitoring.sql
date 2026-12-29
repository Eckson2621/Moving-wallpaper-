ALTER TABLE public.device_profiles ADD COLUMN IF NOT EXISTS trial_plan text, ADD COLUMN IF NOT EXISTS trial_consumed_at timestamptz;
CREATE TABLE IF NOT EXISTS public.ai_generation_usage(user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,usage_date date NOT NULL DEFAULT (timezone('utc',now()))::date,generation_count integer NOT NULL DEFAULT 0 CHECK(generation_count>=0),updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,usage_date));
ALTER TABLE public.ai_generation_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_generation_usage FROM anon,authenticated;
GRANT ALL ON public.ai_generation_usage TO service_role;
CREATE INDEX IF NOT EXISTS device_profiles_last_seen_idx ON public.device_profiles(last_seen_at DESC);
CREATE INDEX IF NOT EXISTS subscriptions_user_status_end_idx ON public.subscriptions(user_id,status,ends_at DESC);
CREATE INDEX IF NOT EXISTS payment_records_status_submitted_idx ON public.payment_records(status,submitted_at DESC);
INSERT INTO public.app_settings(key,value) VALUES
('subscription_plans','{"free":{"price_tzs_monthly":0,"price_tzs_yearly":0,"wallpaper_limit":30,"ai_daily_limit":3,"ads":true,"quality":"standard"},"pro_monthly":{"price_tzs":3500,"price_usd":2.99,"duration_days":30,"wallpaper_limit":null,"ai_daily_limit":null,"ads":false,"quality":"4K","weekly_new":true},"pro_yearly":{"price_tzs":25000,"price_usd":19.99,"duration_days":365,"wallpaper_limit":null,"ai_daily_limit":null,"ads":false,"quality":"4K","weekly_new":true},"pro_lifetime":{"price_tzs":65000,"price_usd":39.99,"duration_days":null,"wallpaper_limit":null,"ai_daily_limit":null,"ads":false,"quality":"4K","weekly_new":true},"pro_trial_days":7}'::jsonb),
('payment_instructions','{"enabled":true,"provider":"Airtel Money Lipa Namba","recipient_name":"ECKSON AMULIKE MWAMPAJA","recipient_number":"653740570","instructions":"Lipa kwa Airtel Money Lipa Namba 653740570. Jina la mpokeaji: ECKSON AMULIKE MWAMPAJA. Baada ya kulipa, weka namba ya simu uliyotumia na transaction/reference ID hapa. Subscription itawashwa baada ya Super Admin kuthibitisha muamala."}'::jsonb)
ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now();
CREATE OR REPLACE FUNCTION public.review_mamu_payment(p_payment_id uuid,p_decision text,p_reviewer uuid,p_review_note text DEFAULT NULL)
RETURNS TABLE(payment_id uuid,subscription_id uuid,status text,subscription_ends_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp' AS $$
DECLARE v_payment public.payment_records%ROWTYPE; v_subscription public.subscriptions%ROWTYPE; v_start timestamptz; v_end timestamptz; v_plan text;
BEGIN
IF p_decision NOT IN ('confirm','reject') THEN RAISE EXCEPTION 'invalid_decision'; END IF;
IF p_reviewer IS NULL OR NOT EXISTS(SELECT 1 FROM public.admin_roles WHERE user_id=p_reviewer AND role='super_admin') THEN RAISE EXCEPTION 'super_admin_required'; END IF;
SELECT * INTO v_payment FROM public.payment_records WHERE id=p_payment_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;
IF v_payment.status<>'pending' THEN RAISE EXCEPTION 'payment_already_reviewed'; END IF;
SELECT * INTO v_subscription FROM public.subscriptions WHERE id=v_payment.subscription_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'subscription_not_found'; END IF;
v_plan:=v_subscription.plan_code;
IF p_decision='confirm' THEN
IF NOT ((v_plan='pro_monthly' AND v_payment.amount_tzs=3500) OR (v_plan='pro_yearly' AND v_payment.amount_tzs=25000) OR (v_plan='pro_lifetime' AND v_payment.amount_tzs=65000)) THEN RAISE EXCEPTION 'payment_amount_plan_mismatch'; END IF;
SELECT greatest(now(),coalesce(max(s.ends_at),now())) INTO v_start FROM public.subscriptions s WHERE s.user_id=v_subscription.user_id AND s.status='active' AND s.ends_at>now() AND s.plan_code<>'pro_lifetime';
IF v_plan='pro_lifetime' THEN v_end:=NULL; ELSIF v_plan='pro_monthly' THEN v_end:=v_start+interval '30 days'; ELSE v_end:=v_start+interval '365 days'; END IF;
UPDATE public.subscriptions SET status='active',starts_at=v_start,ends_at=v_end WHERE id=v_subscription.id;
UPDATE public.payment_records SET status='confirmed',reviewed_at=now(),reviewed_by=p_reviewer,review_note=coalesce(p_review_note,'Airtel Lipa payment verified by Super Admin') WHERE id=v_payment.id;
RETURN QUERY SELECT v_payment.id,v_subscription.id,'confirmed'::text,v_end;
ELSE
UPDATE public.subscriptions SET status='rejected' WHERE id=v_subscription.id;
UPDATE public.payment_records SET status='rejected',reviewed_at=now(),reviewed_by=p_reviewer,review_note=coalesce(p_review_note,'Rejected by Super Admin') WHERE id=v_payment.id;
RETURN QUERY SELECT v_payment.id,v_subscription.id,'rejected'::text,NULL::timestamptz;
END IF; END; $$;
REVOKE ALL ON FUNCTION public.review_mamu_payment(uuid,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_mamu_payment(uuid,text,uuid,text) TO service_role;