-- Allow every active workspace member to manage accounting records.
-- Workspace ownership remains required for workspace-level administration.
DROP POLICY IF EXISTS accounts_owner_delete ON public.accounts;
CREATE POLICY accounts_member_delete ON public.accounts
  FOR DELETE TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS payments_owner_delete ON public.payments;
CREATE POLICY payments_member_delete ON public.payments
  FOR DELETE TO authenticated
  USING (private.is_workspace_member(workspace_id));

CREATE OR REPLACE FUNCTION public.delete_workspace_account(target_workspace uuid, target_account uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE deleted_count integer;
BEGIN
  IF NOT private.is_workspace_member(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_member';
  END IF;
  DELETE FROM public.accounts
  WHERE id=target_account AND workspace_id=target_workspace;
  GET DIAGNOSTICS deleted_count=ROW_COUNT;
  RETURN deleted_count>0;
END
$function$;

CREATE OR REPLACE FUNCTION public.delete_workspace_payment(target_workspace uuid, target_payment uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE deleted_count integer;
BEGIN
  IF NOT private.is_workspace_member(target_workspace) THEN
    RAISE EXCEPTION 'not_workspace_member';
  END IF;
  DELETE FROM public.payments
  WHERE id=target_payment AND workspace_id=target_workspace;
  GET DIAGNOSTICS deleted_count=ROW_COUNT;
  RETURN deleted_count>0;
END
$function$;
