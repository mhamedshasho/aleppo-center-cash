-- Dollar banknote records.
-- Actual photo bytes remain in each app user's own Telegram account; Neon stores
-- only metadata and Telegram message/file references.
CREATE SEQUENCE IF NOT EXISTS public.dollar_banknote_number_seq;

CREATE TABLE IF NOT EXISTS public.dollar_banknotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dollar_id text NOT NULL UNIQUE DEFAULT (
    'USD-' || lpad(nextval('public.dollar_banknote_number_seq'::regclass)::text, 6, '0')
  ),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  payment_name text NOT NULL CHECK (length(trim(payment_name)) > 0),
  payment_date date NOT NULL,
  front_telegram_chat_id text,
  front_telegram_message_id bigint,
  front_telegram_file_id text,
  back_telegram_chat_id text,
  back_telegram_message_id bigint,
  back_telegram_file_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dollar_banknotes_front_reference_complete CHECK (
    (front_telegram_chat_id IS NULL AND front_telegram_message_id IS NULL AND front_telegram_file_id IS NULL)
    OR
    (front_telegram_chat_id IS NOT NULL AND front_telegram_message_id IS NOT NULL)
  ),
  CONSTRAINT dollar_banknotes_back_reference_complete CHECK (
    (back_telegram_chat_id IS NULL AND back_telegram_message_id IS NULL AND back_telegram_file_id IS NULL)
    OR
    (back_telegram_chat_id IS NOT NULL AND back_telegram_message_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS dollar_banknotes_workspace_account_date_idx
  ON public.dollar_banknotes (workspace_id, account_id, payment_date DESC);

CREATE INDEX IF NOT EXISTS dollar_banknotes_owner_idx
  ON public.dollar_banknotes (owner_user_id, created_at DESC);

ALTER TABLE public.dollar_banknotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dollar_banknotes_workspace_member_select ON public.dollar_banknotes;
CREATE POLICY dollar_banknotes_workspace_member_select
  ON public.dollar_banknotes FOR SELECT TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS dollar_banknotes_workspace_member_insert ON public.dollar_banknotes;
CREATE POLICY dollar_banknotes_workspace_member_insert
  ON public.dollar_banknotes FOR INSERT TO authenticated
  WITH CHECK (
    private.is_workspace_member(workspace_id)
    AND owner_user_id = (SELECT auth.user_id()::text)
  );

DROP POLICY IF EXISTS dollar_banknotes_workspace_member_update ON public.dollar_banknotes;
CREATE POLICY dollar_banknotes_workspace_member_update
  ON public.dollar_banknotes FOR UPDATE TO authenticated
  USING (private.is_workspace_member(workspace_id) AND owner_user_id = (SELECT auth.user_id()::text))
  WITH CHECK (private.is_workspace_member(workspace_id) AND owner_user_id = (SELECT auth.user_id()::text));

DROP POLICY IF EXISTS dollar_banknotes_workspace_member_delete ON public.dollar_banknotes;
CREATE POLICY dollar_banknotes_workspace_member_delete
  ON public.dollar_banknotes FOR DELETE TO authenticated
  USING (private.is_workspace_member(workspace_id) AND owner_user_id = (SELECT auth.user_id()::text));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.dollar_banknotes TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.dollar_banknote_number_seq TO authenticated;
