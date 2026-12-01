CREATE TABLE IF NOT EXISTS public.password_failed_verification_attempts (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  last_failed_at timestamptz NOT NULL
);

ALTER TABLE public.password_failed_verification_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.password_failed_verification_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.hook_password_verification_attempt(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid;
  v_attempted_at timestamptz := clock_timestamp();
  v_recorded_user_id uuid;
BEGIN
  IF COALESCE((event ->> 'valid')::boolean, false) THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  v_user_id := NULLIF(event ->> 'user_id', '')::uuid;
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('decision', 'continue');
  END IF;

  INSERT INTO public.password_failed_verification_attempts AS attempts (user_id, last_failed_at)
  VALUES (v_user_id, v_attempted_at)
  ON CONFLICT (user_id) DO UPDATE
    SET last_failed_at = EXCLUDED.last_failed_at
    WHERE attempts.last_failed_at <= EXCLUDED.last_failed_at - interval '10 seconds'
  RETURNING attempts.user_id INTO v_recorded_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'error',
      jsonb_build_object(
        'http_code', 429,
        'message', 'Please wait 10 seconds before trying again.'
      )
    );
  END IF;

  RETURN jsonb_build_object('decision', 'continue');
END;
$function$;

REVOKE ALL ON FUNCTION public.hook_password_verification_attempt(jsonb) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.hook_password_verification_attempt(jsonb) TO supabase_auth_admin;
