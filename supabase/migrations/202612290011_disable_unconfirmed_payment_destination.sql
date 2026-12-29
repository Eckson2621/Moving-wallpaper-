-- MAMU must not inherit a payment destination from another EAM product.
update public.app_settings
set value=jsonb_build_object(
 'enabled',false,
 'provider','Mobile Money',
 'recipient_name','',
 'recipient_number','',
 'instructions','Malipo ya MAMU bado hayajawashwa. Super Admin ataweka na kuthibitisha mpokeaji rasmi wa MAMU.'
)
where key='payment_instructions';
