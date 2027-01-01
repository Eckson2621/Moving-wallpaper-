-- Keep the advertised 14-day new-user trial aligned with server-side defaults.
-- Preserve an explicitly configured Super Admin trial duration.
INSERT INTO public.app_settings(key, value)
VALUES ('trial_days', '14'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Keep the public plan configuration aligned when it still carries the old default.
UPDATE public.app_settings
SET value = jsonb_set(value, '{pro_trial_days}', '14'::jsonb, true),
    updated_at = now()
WHERE key = 'subscription_plans'
  AND value->>'pro_trial_days' = '7';
