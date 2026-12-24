-- Maintain monotonic versions for optimistic concurrency on every row update.
-- Clients must never choose the next version themselves.
CREATE OR REPLACE FUNCTION public.increment_row_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  NEW.version := OLD.version + 1;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.increment_row_version() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS accounts_increment_version ON public.accounts;
CREATE TRIGGER accounts_increment_version
BEFORE UPDATE ON public.accounts
FOR EACH ROW
EXECUTE FUNCTION public.increment_row_version();

DROP TRIGGER IF EXISTS payments_increment_version ON public.payments;
CREATE TRIGGER payments_increment_version
BEFORE UPDATE ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.increment_row_version();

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

-- The three-argument compatibility overload can delete only accounts
-- without payments. The current client uses the four-argument overload below.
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
  RETURN public.delete_workspace_account(
    target_workspace,
    target_account,
    expected_version,
    '[]'::jsonb
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_workspace_account(
  target_workspace uuid,
  target_account uuid,
  expected_version bigint,
  expected_payment_versions jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  actual_version bigint;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_workspace_owner(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_owner';
  END IF;

  IF expected_version IS NULL OR expected_version < 1
     OR expected_payment_versions IS NULL
     OR jsonb_typeof(expected_payment_versions) <> 'array' THEN
    RAISE EXCEPTION 'expected_version_required'
      USING ERRCODE = 'P0001';
  END IF;

  -- Lock the parent first. The FK on payments prevents concurrent inserts
  -- while this FOR UPDATE lock is held; then lock all current children.
  SELECT version
    INTO actual_version
    FROM public.accounts
   WHERE id = target_account
     AND workspace_id = target_workspace
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF actual_version <> expected_version THEN
    RAISE EXCEPTION 'sync_conflict'
      USING ERRCODE = 'P0001';
  END IF;

  PERFORM id
    FROM public.payments
   WHERE workspace_id = target_workspace
     AND account_id = target_account
   ORDER BY id
   FOR UPDATE;

  -- Every current payment must be present at exactly the version the client
  -- last read, and the client may not submit extra/stale payment IDs.
  IF EXISTS (
    SELECT 1
      FROM public.payments p
      LEFT JOIN jsonb_to_recordset(expected_payment_versions)
        AS expected(id uuid, version bigint)
        ON expected.id = p.id
     WHERE p.workspace_id = target_workspace
       AND p.account_id = target_account
       AND (expected.id IS NULL OR expected.version IS DISTINCT FROM p.version)
  ) OR EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(expected_payment_versions)
        AS expected(id uuid, version bigint)
      LEFT JOIN public.payments p
        ON p.id = expected.id
       AND p.workspace_id = target_workspace
       AND p.account_id = target_account
     WHERE p.id IS NULL
  ) THEN
    RAISE EXCEPTION 'sync_conflict'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.accounts
   WHERE id = target_account
     AND workspace_id = target_workspace
     AND version = expected_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'sync_conflict'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN true;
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

REVOKE ALL ON FUNCTION public.delete_workspace_account(uuid, uuid, bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_workspace_account(uuid, uuid, bigint, jsonb) TO authenticated, service_role;
