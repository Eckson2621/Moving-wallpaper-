-- The original 4-argument review_mamu_payment routine is the one used by review-payment.
-- Remove the temporary 3-argument overload to avoid duplicate RPC surfaces.
DROP FUNCTION IF EXISTS public.review_mamu_payment(uuid, text, uuid);
