-- Prevent stale clients from deleting newer account/payment versions.
-- Keep the legacy two-argument RPC signatures, but make them fail closed.
-- New clients must supply the version they last read.

CREATE OR REPLACE FUNCTION public.delete_workspace_account(
  target_workspace uuid,
  target_account uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_workspace_owner(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_owner';
  END IF;

  RAISE EXCEPTION 'expected_version_required'
    USING ERRCODE = 'P0001';
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_workspace_payment(
  target_workspace uuid,
  target_payment uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_workspace_owner(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_owner';
  END IF;

  RAISE EXCEPTION 'expected_version_required'
    USING ERRCODE = 'P0001';
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_workspace_account(
  target_workspace uuid,
  target_account uuid,
  expected_version bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_workspace_owner(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_owner';
  END IF;

  IF expected_version IS NULL OR expected_version < 1 THEN
    RAISE EXCEPTION 'expected_version_required'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.accounts
   WHERE id = target_account
     AND workspace_id = target_workspace
     AND version = expected_version;

  IF FOUND THEN
    RETURN true;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.accounts
     WHERE id = target_account
       AND workspace_id = target_workspace
  ) THEN
    RAISE EXCEPTION 'sync_conflict'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_workspace_payment(
  target_workspace uuid,
  target_payment uuid,
  expected_version bigint
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_workspace_owner(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_owner';
  END IF;

  IF expected_version IS NULL OR expected_version < 1 THEN
    RAISE EXCEPTION 'expected_version_required'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.payments
   WHERE id = target_payment
     AND workspace_id = target_workspace
     AND version = expected_version;

  IF FOUND THEN
    RETURN true;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.payments
     WHERE id = target_payment
       AND workspace_id = target_workspace
  ) THEN
    RAISE EXCEPTION 'sync_conflict'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_workspace_account(uuid, uuid, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_workspace_payment(uuid, uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_workspace_account(uuid, uuid, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_workspace_payment(uuid, uuid, bigint) TO authenticated, service_role;
