-- Security hardening for Neon-backed RLS helpers.
-- Keep these SECURITY DEFINER predicates callable by authenticated sessions
-- for RLS evaluation, but never expose them to the PUBLIC pseudo-role.
REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.is_workspace_owner(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_workspace_owner(uuid) TO authenticated;

-- Keep pg_temp last and trusted schemas explicit in SECURITY DEFINER search paths.
ALTER FUNCTION private.is_workspace_member(uuid)
  SET search_path = pg_catalog, public, auth, neon_auth, pg_temp;
ALTER FUNCTION private.is_workspace_owner(uuid)
  SET search_path = pg_catalog, public, auth, neon_auth, pg_temp;
