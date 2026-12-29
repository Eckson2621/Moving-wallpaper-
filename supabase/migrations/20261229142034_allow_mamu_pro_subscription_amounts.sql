ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_amount_tzs_check;
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_code_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_amount_tzs_check CHECK (amount_tzs IN (3500,25000,65000,5000,50000));
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_code_check CHECK (plan_code IN ('monthly','yearly','pro_monthly','pro_yearly','pro_lifetime'));
ALTER TABLE public.payment_records DROP CONSTRAINT IF EXISTS payment_records_amount_tzs_check;
ALTER TABLE public.payment_records ADD CONSTRAINT payment_records_amount_tzs_check CHECK (amount_tzs IN (3500,25000,65000,5000,50000));
UPDATE public.device_profiles SET trial_plan='pro',trial_consumed_at=coalesce(trial_consumed_at,trial_started_at)
WHERE trial_started_at IS NOT NULL AND trial_plan IS NULL;
