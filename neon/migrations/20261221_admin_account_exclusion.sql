-- Keep administrator accounts out of customer access records and lists.
CREATE OR REPLACE FUNCTION public.get_my_app_access()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
DECLARE current_id uuid := auth.uid(); result public.app_access%ROWTYPE; admin_flag boolean;
BEGIN
  IF current_id IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  admin_flag := private.is_app_admin();
  IF NOT admin_flag THEN
    INSERT INTO public.app_access(user_id) VALUES (current_id) ON CONFLICT (user_id) DO NOTHING;
    SELECT * INTO result FROM public.app_access WHERE user_id=current_id;
  END IF;
  RETURN jsonb_build_object(
    'status', CASE WHEN admin_flag THEN 'admin' ELSE result.status END,
    'is_paid', coalesce(result.is_paid,false), 'free_slot', coalesce(result.free_slot,false),
    'trial_started_at', result.trial_started_at, 'trial_ends_at', result.trial_ends_at,
    'is_admin', admin_flag,
    'has_access', admin_flag OR result.status IN ('free','paid')
      OR (result.status='trial' AND result.trial_ends_at > now())
  );
END
$$;

CREATE OR REPLACE FUNCTION public.admin_list_app_users()
RETURNS TABLE(user_id uuid, email text, display_name text, status text, is_paid boolean,
  free_slot boolean, trial_ends_at timestamptz, created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
BEGIN
  IF NOT private.is_app_admin() THEN RAISE EXCEPTION 'not_app_admin'; END IF;
  RETURN QUERY
  SELECT u.id, u.email, u.name, a.status, a.is_paid, a.free_slot, a.trial_ends_at, u."createdAt"
  FROM neon_auth."user" u
  LEFT JOIN public.app_access a ON a.user_id=u.id
  WHERE NOT EXISTS (SELECT 1 FROM private.app_admins aa WHERE aa.user_id=u.id)
  ORDER BY u."createdAt" DESC;
END
$$;
