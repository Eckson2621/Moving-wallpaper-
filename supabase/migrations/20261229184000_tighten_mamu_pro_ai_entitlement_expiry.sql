CREATE OR REPLACE FUNCTION public.reserve_mamu_ai_generation(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','pg_temp'
AS $$
DECLARE
  v_pro boolean := false;
  v_count integer;
  v_timezone text;
  v_date date;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'user_required'; END IF;

  SELECT coalesce(timezone_name, 'Africa/Dar_es_Salaam')
  INTO v_timezone
  FROM public.device_profiles
  WHERE user_id = p_user_id;
  v_timezone := coalesce(v_timezone, 'Africa/Dar_es_Salaam');

  BEGIN
    v_date := (now() AT TIME ZONE v_timezone)::date;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_date := (now() AT TIME ZONE 'Africa/Dar_es_Salaam')::date;
  END;

  SELECT
    EXISTS (
      SELECT 1
      FROM public.subscriptions s
      WHERE s.user_id = p_user_id
        AND s.status = 'active'
        AND s.plan_code IN ('pro_monthly','pro_yearly','pro_lifetime')
        AND (
          s.ends_at > now()
          OR (s.plan_code = 'pro_lifetime' AND s.ends_at IS NULL)
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.device_profiles d
      WHERE d.user_id = p_user_id
        AND d.trial_plan = 'pro'
        AND d.trial_ends_at > now()
    )
  INTO v_pro;

  IF v_pro THEN
    RETURN jsonb_build_object('allowed', true, 'tier', 'pro', 'unlimited', true);
  END IF;

  INSERT INTO public.ai_generation_usage(user_id, usage_date, generation_count)
  VALUES (p_user_id, v_date, 1)
  ON CONFLICT(user_id, usage_date)
  DO UPDATE SET
    generation_count = public.ai_generation_usage.generation_count + 1,
    updated_at = now()
  WHERE public.ai_generation_usage.generation_count < 3
  RETURNING generation_count INTO v_count;

  IF v_count IS NULL THEN
    SELECT generation_count INTO v_count
    FROM public.ai_generation_usage
    WHERE user_id = p_user_id AND usage_date = v_date;
    RETURN jsonb_build_object(
      'allowed', false, 'tier', 'free', 'daily_limit', 3,
      'used', coalesce(v_count, 3), 'remaining', 0
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', true, 'tier', 'free', 'daily_limit', 3,
    'used', v_count, 'remaining', greatest(0, 3 - v_count)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_mamu_ai_generation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_mamu_ai_generation(uuid) TO service_role;
