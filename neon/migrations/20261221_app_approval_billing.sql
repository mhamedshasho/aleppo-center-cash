-- App-level approval, trial, free launch slots and paid access.
-- The administrator is identified by a server-side allowlist, never by client state.
CREATE TABLE IF NOT EXISTS private.app_admins (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO private.app_admins(user_id,email)
SELECT id, lower(email)
FROM neon_auth."user"
WHERE lower(email)='mhamedshasho2010@gmail.com'
ON CONFLICT (user_id) DO UPDATE SET email=excluded.email;

CREATE TABLE IF NOT EXISTS public.app_access (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','free','trial','paid','suspended')),
  is_paid boolean NOT NULL DEFAULT false,
  free_slot boolean NOT NULL DEFAULT false,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  approved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.app_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_access FROM PUBLIC, authenticated;

CREATE OR REPLACE FUNCTION private.is_app_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, private, auth, neon_auth, pg_temp
AS $$ SELECT EXISTS (SELECT 1 FROM private.app_admins WHERE user_id = auth.uid()) $$;

CREATE OR REPLACE FUNCTION private.has_app_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
  SELECT private.is_app_admin() OR EXISTS (
    SELECT 1 FROM public.app_access a
    WHERE a.user_id = auth.uid()
      AND (a.status IN ('free','paid') OR (a.status='trial' AND a.trial_ends_at > now()))
  )
$$;

CREATE OR REPLACE FUNCTION public.get_my_app_access()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
DECLARE current_id uuid := auth.uid(); result public.app_access%ROWTYPE; admin_flag boolean;
BEGIN
  IF current_id IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  admin_flag := private.is_app_admin();
  INSERT INTO public.app_access(user_id) VALUES (current_id) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO result FROM public.app_access WHERE user_id=current_id;
  RETURN jsonb_build_object(
    'status', CASE WHEN admin_flag THEN 'admin' ELSE result.status END,
    'is_paid', result.is_paid, 'free_slot', result.free_slot,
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
  ORDER BY u."createdAt" DESC;
END
$$;

CREATE OR REPLACE FUNCTION public.admin_approve_app_user(target_user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
DECLARE free_count integer; chosen_status text; ends_at timestamptz;
BEGIN
  IF NOT private.is_app_admin() THEN RAISE EXCEPTION 'not_app_admin'; END IF;
  PERFORM pg_advisory_xact_lock(77202121);
  IF NOT EXISTS (SELECT 1 FROM neon_auth."user" WHERE id=target_user) THEN RAISE EXCEPTION 'user_not_found'; END IF;
  INSERT INTO public.app_access(user_id) VALUES(target_user) ON CONFLICT (user_id) DO NOTHING;
  SELECT count(*)::integer INTO free_count FROM public.app_access WHERE free_slot=true AND status='free';
  IF free_count < 10 THEN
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
    'free_slots_used',CASE WHEN chosen_status='free' THEN free_count+1 ELSE free_count END);
END
$$;

CREATE OR REPLACE FUNCTION public.admin_set_app_user_paid(target_user uuid, paid boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
BEGIN
  IF NOT private.is_app_admin() THEN RAISE EXCEPTION 'not_app_admin'; END IF;
  IF NOT EXISTS (SELECT 1 FROM neon_auth."user" WHERE id=target_user) THEN RAISE EXCEPTION 'user_not_found'; END IF;
  INSERT INTO public.app_access(user_id) VALUES(target_user) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.app_access SET status=CASE WHEN paid THEN 'paid' ELSE 'suspended' END,
    is_paid=paid, free_slot=false, trial_ends_at=NULL,
    approved_at=CASE WHEN paid THEN coalesce(approved_at,now()) ELSE approved_at END,
    updated_at=now(), updated_by=auth.uid()
  WHERE user_id=target_user;
  RETURN true;
END
$$;

CREATE OR REPLACE FUNCTION public.admin_suspend_app_user(target_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth, neon_auth, pg_temp
AS $$
BEGIN
  IF NOT private.is_app_admin() THEN RAISE EXCEPTION 'not_app_admin'; END IF;
  UPDATE public.app_access SET status='suspended', is_paid=false, free_slot=false,
    updated_at=now(), updated_by=auth.uid() WHERE user_id=target_user;
  RETURN FOUND;
END
$$;

CREATE OR REPLACE FUNCTION private.is_workspace_member(target_workspace uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'neon_auth', 'pg_temp'
AS $$
  SELECT private.has_app_access() AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=target_workspace AND wm.user_id=auth.uid() AND wm.active=true
  )
$$;

CREATE OR REPLACE FUNCTION private.is_workspace_owner(target_workspace uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'neon_auth', 'pg_temp'
AS $$
  SELECT private.has_app_access() AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id=target_workspace AND wm.user_id=auth.uid()
      AND wm.active=true AND wm.role='owner'
  )
$$;

-- Workspace creation and joining are also blocked until app access is approved.
CREATE OR REPLACE FUNCTION public.create_workspace(workspace_name text, display_name text DEFAULT ''::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'private', 'auth', 'pg_temp'
AS $function$
DECLARE new_id uuid; active_count integer; base_slug text; candidate_slug text; suffix integer:=1;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 IF NOT private.has_app_access() THEN RAISE EXCEPTION 'app_access_pending'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 IF char_length(trim(workspace_name)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'invalid_workspace_name'; END IF;
 SELECT count(*)::integer INTO active_count FROM public.workspace_members WHERE user_id=auth.uid() AND active=true;
 IF active_count>=2 THEN RAISE EXCEPTION 'workspace_limit_reached'; END IF;
 base_slug:=trim(both '-' from regexp_replace(upper(trim(workspace_name)),'[^A-Z0-9]+','-','g'));
 IF base_slug='' THEN base_slug:='WORKSPACE'; END IF;
 candidate_slug:=base_slug;
 WHILE EXISTS(SELECT 1 FROM public.workspaces WHERE slug=candidate_slug) LOOP
  suffix:=suffix+1; candidate_slug:=base_slug||'-'||suffix::text;
 END LOOP;
 INSERT INTO public.workspaces(name,slug) VALUES(trim(workspace_name),candidate_slug) RETURNING id INTO new_id;
 INSERT INTO public.profiles(user_id,display_name) VALUES(auth.uid(),trim(display_name))
 ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
 INSERT INTO public.workspace_members(workspace_id,user_id,role) VALUES(new_id,auth.uid(),'owner');
 RETURN new_id;
END $function$;

CREATE OR REPLACE FUNCTION public.join_workspace(target_workspace uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'private', 'auth', 'pg_temp'
AS $function$
DECLARE workspace_name text; member_count integer; active_count integer; already_member boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 IF NOT private.has_app_access() THEN RAISE EXCEPTION 'app_access_pending'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 SELECT EXISTS(SELECT 1 FROM public.workspace_members WHERE workspace_id=target_workspace
   AND user_id=auth.uid() AND active=true) INTO already_member;
 SELECT w.name INTO workspace_name FROM public.workspaces w WHERE w.id=target_workspace;
 IF workspace_name IS NULL THEN RAISE EXCEPTION 'workspace_not_found'; END IF;
 IF already_member THEN RETURN jsonb_build_object('id',target_workspace,'name',workspace_name,'role','member'); END IF;
 SELECT count(*)::integer INTO active_count FROM public.workspace_members WHERE user_id=auth.uid() AND active=true;
 IF active_count>=2 THEN RAISE EXCEPTION 'workspace_limit_reached'; END IF;
 SELECT count(*)::integer INTO member_count FROM public.workspace_members WHERE workspace_id=target_workspace AND active=true;
 IF member_count>=2 THEN RAISE EXCEPTION 'workspace_full'; END IF;
 INSERT INTO public.workspace_members(workspace_id,user_id,role) VALUES(target_workspace,auth.uid(),'member')
 ON CONFLICT(workspace_id,user_id) DO UPDATE SET active=true,removed_at=NULL,role='member';
 RETURN jsonb_build_object('id',target_workspace,'name',workspace_name,'role','member');
END $function$;

REVOKE ALL ON FUNCTION private.is_app_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.has_app_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_app_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_app_access() TO authenticated;
REVOKE ALL ON FUNCTION public.get_my_app_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_app_access() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_list_app_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_app_users() TO authenticated;
REVOKE ALL ON FUNCTION public.admin_approve_app_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_approve_app_user(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_set_app_user_paid(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_app_user_paid(uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_suspend_app_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_suspend_app_user(uuid) TO authenticated;
