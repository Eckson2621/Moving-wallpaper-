-- MAMU must not inherit a payment destination or pricing tiers from another EAM product.
update public.app_settings
set value=jsonb_build_object(
 'enabled',false,
 'provider','Mobile Money',
 'recipient_name','',
 'recipient_number','',
 'instructions','Malipo ya MAMU bado hayajawashwa. Super Admin ataweka na kuthibitisha mpokeaji rasmi wa MAMU.'
)
where key='payment_instructions';

update public.app_settings
set value='{"trial_days":7,"monthly":{"price_tzs":5000,"duration_days":30},"yearly":{"price_tzs":50000,"duration_days":365},"currency":"TZS"}'::jsonb
where key='subscription_plans';

update public.app_settings
set value='{"monthly":5000,"yearly":50000,"currency":"TZS"}'::jsonb
where key='subscription_prices';
