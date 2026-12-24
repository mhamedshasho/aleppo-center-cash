# Supabase backend

This repository is restored to the existing Supabase project:

- Project ref: `xjiugcycrmthmaclvcwx`
- Region: `eu-central-1`
- Frontend client: `@supabase/supabase-js`
- Authentication: Supabase Auth
- Database access: PostgreSQL with RLS
- Server-side operations: Supabase Edge Functions

## Live project state checked on 2026-12-24

The restored project reported `ACTIVE_HEALTHY`. The workspace, accounts, payments, profile, audit, and workspace-lock tables were present. Existing RLS policies and workspace RPC functions were also present.

Deployed Edge Functions:

- `workspace-backup` — active, version 10. The source in this repository was compared byte-for-byte with the deployed function.
- `push-notification` — active, version 4. Its source was restored from the deployed function.

## Authentication redirect configuration

For the Cloudflare deployment, set the Supabase Auth Site URL to:

`https://aleppo-center-cash.pages.dev`

Add this Redirect URL to Authentication → URL Configuration:

`https://aleppo-center-cash.pages.dev/**`

If a custom domain is added later, add its HTTPS origin and wildcard path there as well. The sign-up flow requests a redirect to the current browser origin.

## Migration safety

The SQL files in `supabase/migrations/` were restored from the last pre-Neon repository snapshot. The live project's migration history contains 17 applied versions, and some historical local filenames do not exactly match the version identifiers reported by the live project.

**Do not run `supabase db push`, `supabase db reset`, or apply these SQL files blindly.** First reconcile the local migration history with the live project's migration history and inspect the resulting diff. No SQL migrations were applied during this restoration.

## Secrets and client configuration

The browser uses only the Supabase publishable key. Never put a service-role key in `VITE_*` variables or client-side source. Service-role credentials belong only in Supabase Edge Function secrets.

The web build reads:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

