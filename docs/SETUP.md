# Setup

## Requirements

- Node.js
- pnpm 10.x
- Access to the configured Neon project

## Environment

Create `.env.local` from `.env.example` and set:

```env
VITE_NEON_DATABASE_URL=https://YOUR_NEON_DATA_API_ENDPOINT/neondb
VITE_NEON_AUTH_URL=https://YOUR_NEON_AUTH_ENDPOINT/neondb/auth
```

These are public client endpoints, not database owner credentials. Never place a database password, owner connection string, private API key, or service secret in a Vite variable.

## Neon project

The production Neon project is provisioned separately. Neon Auth must allow email/password sign-up and email verification, and its trusted origins must include each deployed application origin. The database must have the application's workspace/account/payment schema, RLS policies, and required RPC functions.

The files under `neon/migrations/` are incremental hardening migrations. They are not a replacement for the existing production schema. Review and apply them only to the intended Neon branch.

## Local development

```bash
pnpm install
pnpm check
pnpm build
pnpm dev
```

## Email verification

New accounts must verify their email using the one-time code sent by Neon Auth. The app includes a verification-code form and a resend-code action. Check the Neon Auth email configuration and trusted origins if delivery or verification fails.

## Data safety

Do not delete or recreate the production Neon project to troubleshoot authentication. Do not run destructive migrations against production. Export and test restoration before any schema change.
