# Production migration reconciliation

Checked against the live Supabase project `xjiugcycrmthmaclvcwx` on 2026-12-24.

## Live migration history

The production database reports these 17 applied migration versions:

| Applied version | Recorded name |
|---|---|
| 20260924161613 | rls_performance_and_security_hardening |
| 20260924161647 | workspace_member_rls_policy_split |
| 20260924235057 | workspace_slugs_and_canonical_routes |
| 20260925174023 | 20260925010000_activity_audit_log |
| 20260925174841 | fix_activity_audit_trigger_cross_table_fields |
| 20260925174928 | fix_activity_audit_action_mapping |
| 20260925180059 | members_have_full_workspace_permissions |
| 20260925201257 | workspace_restoration_backups |
| 20260925203859 | harden_restore_audit_trigger |
| 20260925211716 | revoke_anon_delete_rpc_execute |
| 20260928134901 | two_workspace_limit |
| 20260928140646 | workspace_delete_owner_fix |
| 20261004110359 | fix_workspace_settings_permissions |
| 20261018141139 | add_invoice_theme_preference |
| 20261018145524 | remove_duplicate_crud_audit_rows |
| 20261022135604 | workspace_shared_access_lock |
| 20261104141502 | workspace_lock_removal |

## Repository migration files

The restoration branch currently contains these 18 SQL files:

- `001_initial_schema.sql`
- `002_harden_workspace_and_account_deletion.sql`
- `003_rls_performance_and_security_hardening.sql`
- `004_workspace_member_rls_policy_split.sql`
- `20260925000000_delete_my_workspace.sql`
- `20260925001000_harden_workspace_delete_rpc.sql`
- `20260925003000_workspace_canonical_route.sql`
- `20260925010000_activity_audit_log.sql`
- `20260925030000_workspace_restoration_backups.sql`
- `20260925040000_harden_restore_audit_trigger.sql`
- `20260925211716_revoke_anon_delete_rpc_execute.sql`
- `20260928150000_two_workspace_limit.sql`
- `20261004000000_shared_workspace_settings.sql`
- `20261004010000_fix_workspace_settings_permissions.sql`
- `20261018141139_add_invoice_theme_preference.sql`
- `20261018145000_remove_duplicate_crud_audit_rows.sql`
- `20261022130000_workspace_shared_access_lock.sql`
- `20261104135500_workspace_lock_removal.sql`

## Why this is not reconciled yet

The local filenames do not form a one-to-one version match with production:

- The repository contains two early bootstrap/hardening scripts named `001_...` and `002_...` that are not listed as applied versions in the live migration history.
- Several live migration versions have no same-version local filename.
- Some local migration files have different timestamps from the matching production migration records.
- The production schema currently contains the workspace, account, payment, audit, backup, settings, and lock objects, but matching the final schema alone does not prove that a proposed migration sequence is safe to replay.

## Safety rule

**Do not run `supabase db push`, `supabase db reset`, or apply any file in this directory to production until each live version has been matched to its exact SQL and the local history has been reconciled.**

No migration was applied and no production data was changed during this inspection. The next safe step is to recover the exact historical SQL for the missing live versions from repository history/backups, compare each migration with the live schema, then produce a reviewed baseline. Do not invent no-op migrations or rename files solely to silence migration drift.
