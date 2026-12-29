-- Atomic payment review routine; retained in migration history before the unused overload is removed.
CREATE OR REPLACE FUNCTION public.review_mamu_payment(
  p_payment_id uuid,
  p_decision text,
  p_reviewer_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_payment public.payment_records%ROWTYPE;
  v_subscription public.subscriptions%ROWTYPE;
  v_subscription_id uuid;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
BEGIN
  IF p_decision NOT IN ('confirm', 'reject') THEN RAISE EXCEPTION 'Invalid payment decision'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = p_reviewer_id AND role IN ('super_admin', 'finance_admin')) THEN
    RAISE EXCEPTION 'Not authorized to review MAMU payments';
  END IF;
  SELECT * INTO v_payment FROM public.payment_records WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment record not found'; END IF;
  IF v_payment.status <> 'pending' THEN RAISE EXCEPTION 'Payment is no longer pending'; END IF;

  IF p_decision = 'reject' THEN
    UPDATE public.payment_records SET status = 'rejected', reviewed_at = now(), reviewed_by = p_reviewer_id,
      review_note = 'Rejected by finance review' WHERE id = p_payment_id;
    IF v_payment.subscription_id IS NOT NULL THEN
      UPDATE public.subscriptions SET status = 'rejected' WHERE id = v_payment.subscription_id AND status = 'pending';
    END IF;
    RETURN jsonb_build_object('status', 'rejected', 'payment_id', p_payment_id);
  END IF;

  IF v_payment.amount_tzs NOT IN (5000, 50000) THEN RAISE EXCEPTION 'Unsupported MAMU subscription amount'; END IF;
  IF v_payment.subscription_id IS NOT NULL THEN
    SELECT * INTO v_subscription FROM public.subscriptions WHERE id = v_payment.subscription_id FOR UPDATE;
  END IF;
  v_starts_at := CASE WHEN v_subscription.id IS NOT NULL AND v_subscription.status = 'active' AND v_subscription.ends_at > now()
    THEN v_subscription.ends_at ELSE now() END;
  v_ends_at := v_starts_at + CASE WHEN v_payment.amount_tzs = 5000 THEN interval '30 days' ELSE interval '365 days' END;

  IF v_subscription.id IS NULL THEN
    INSERT INTO public.subscriptions(user_id, plan_code, amount_tzs, status, starts_at, ends_at)
    VALUES (v_payment.user_id, CASE WHEN v_payment.amount_tzs = 5000 THEN 'monthly' ELSE 'yearly' END,
      v_payment.amount_tzs, 'active', v_starts_at, v_ends_at) RETURNING id INTO v_subscription_id;
  ELSE
    v_subscription_id := v_subscription.id;
    UPDATE public.subscriptions SET plan_code = CASE WHEN v_payment.amount_tzs = 5000 THEN 'monthly' ELSE 'yearly' END,
      amount_tzs = v_payment.amount_tzs, status = 'active', starts_at = v_starts_at, ends_at = v_ends_at
      WHERE id = v_subscription_id;
  END IF;
  UPDATE public.payment_records SET status = 'confirmed', subscription_id = v_subscription_id,
    reviewed_at = now(), reviewed_by = p_reviewer_id, review_note = 'Confirmed by finance review'
    WHERE id = p_payment_id;
  RETURN jsonb_build_object('status', 'confirmed', 'payment_id', p_payment_id,
    'subscription_id', v_subscription_id, 'starts_at', v_starts_at, 'ends_at', v_ends_at);
END;
$$;
REVOKE ALL ON FUNCTION public.review_mamu_payment(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_mamu_payment(uuid, text, uuid) TO service_role;
