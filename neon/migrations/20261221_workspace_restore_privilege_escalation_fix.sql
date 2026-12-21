-- Security hardening: workspace backup/restore is an owner-only operation.
-- Prevent members from setting restore credentials, exporting private workspace snapshots,
-- or restoring a crafted snapshot that promotes arbitrary users to workspace owner.
DO $security_patch$
DECLARE
  function_oid oid;
  function_name text;
  function_definition text;
  member_guard text := 'IF NOT private.is_workspace_member(target_workspace) THEN RAISE EXCEPTION ''not_workspace_member''; END IF;';
  owner_guard text := 'IF NOT private.is_workspace_owner(target_workspace) THEN RAISE EXCEPTION ''not_workspace_owner''; END IF;';
  role_mapping text := 'CASE WHEN member_row->>''role''=''owner'' THEN ''owner''::public.workspace_role ELSE ''member''::public.workspace_role END';
  safe_role_mapping text := 'CASE WHEN EXISTS (SELECT 1 FROM public.workspace_members existing_owner WHERE existing_owner.workspace_id=target_workspace AND existing_owner.user_id=(member_row->>''user_id'')::uuid AND existing_owner.role=''owner'' AND existing_owner.active=true) THEN ''owner''::public.workspace_role ELSE ''member''::public.workspace_role END';
BEGIN
  FOR function_oid, function_name IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public'
      AND p.proname IN (
        'create_workspace_backup',
        'export_workspace_snapshot',
        'restore_workspace_backup',
        'restore_workspace_snapshot',
        'set_workspace_restore_password'
      )
  LOOP
    function_definition := pg_get_functiondef(function_oid);
    IF position(member_guard IN function_definition)=0 THEN
      RAISE EXCEPTION 'Expected member authorization guard missing in %', function_oid::regprocedure;
    END IF;
    function_definition := replace(function_definition, member_guard, owner_guard);

    IF function_name = 'restore_workspace_snapshot' THEN
      IF position(role_mapping IN function_definition)=0 THEN
        RAISE EXCEPTION 'Expected snapshot role mapping missing';
      END IF;
      function_definition := replace(function_definition, role_mapping, safe_role_mapping);
    END IF;

    EXECUTE function_definition;
  END LOOP;
END
$security_patch$;
