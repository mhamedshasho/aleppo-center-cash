-- Allocate the 10 free launch seats by registration order, not approval order.
CREATE OR REPLACE FUNCTION public.admin_approve_app_user(target_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
DECLARE free_count integer; earlier_count integer; chosen_status text; ends_at timestamptz; target_created_at timestamptz;
BEGIN
  IF NOT private.is_app_admin() THEN RAISE EXCEPTION 'not_app_admin'; END IF;
  PERFORM pg_advisory_xact_lock(77202121);
  SELECT u."createdAt" INTO target_created_at FROM neon_auth."user" u
  WHERE u.id=target_user
    AND NOT EXISTS (SELECT 1 FROM private.app_admins aa WHERE aa.user_id=u.id);
  IF target_created_at IS NULL THEN RAISE EXCEPTION 'user_not_found_or_admin'; END IF;
  INSERT INTO public.app_access(user_id) VALUES(target_user) ON CONFLICT (user_id) DO NOTHING;
  SELECT count(*)::integer INTO free_count FROM public.app_access WHERE free_slot=true AND status='free';
  SELECT count(*)::integer INTO earlier_count
  FROM neon_auth."user" u
  WHERE NOT EXISTS (SELECT 1 FROM private.app_admins aa WHERE aa.user_id=u.id)
    AND (u."createdAt" < target_created_at OR (u."createdAt" = target_created_at AND u.id < target_user));
  IF free_count < 10 AND earlier_count < 10 THEN
    chosen_status := 'free'; ends_at := NULL;
    UPDATE public.app_access SET status='free', is_paid=false, free_slot=true,
      trial_started_at=NULL, trial_ends_at=NULL, approved_at=now(), updated_at=now(), updated_by=auth.uid()
    WHERE user_id=target_user;
  ELSE
    chosen_status := 'trial'; ends_at := now() + interval '5 days';
    UPDATE public.app_access SET status='trial', is_paid=false, free_slot=false,
      trial_started_at=now(), trial_ends_at=ends_at, approved_at=now(), updated_at=now(), updated_by=auth.uid()
    WHERE user_id=target_user;
  END IF;
  RETURN jsonb_build_object('status',chosen_status,'trial_ends_at',ends_at,
    'free_slots_used',CASE WHEN chosen_status='free' THEN free_count+1 ELSE free_count END,
    'registration_rank',earlier_count+1);
END
$$;
