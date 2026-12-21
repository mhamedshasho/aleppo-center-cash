# Code Documentation

## Overview

Aleppo Center Cash is a React + TypeScript accounting application. Neon Auth manages identity and email verification; Neon PostgreSQL is the authoritative store for workspaces, accounts, payments, and audit records.

## Main integration modules

| Path | Responsibility |
|---|---|
| `client/src/lib/neonClient.ts` | Neon Data API client, Neon Auth helpers, OTP verification, polling channel, and RPC wrappers |
| `client/src/lib/neonClientSync.ts` | Workspace access, account/payment synchronization, conflict handling, and cloud deletion operations |
| `client/src/lib/backup.ts` | Cloud snapshots and encrypted portable restoration files |
| `client/src/components/CloudAuthGate.tsx` | Sign-in, sign-up, email verification, workspace creation, and membership |
| `neon/migrations/` | Incremental Neon database security migrations |

## Provider boundary

The application connects to Neon endpoints only. The Neon JavaScript SDK currently exposes a PostgREST-compatible Data API adapter; its module name contains the word `supabase` for API compatibility, but this does not connect to a Supabase project or use Supabase credentials. Authentication is handled separately by the official Neon Auth client.

## Authentication

Email/password authentication is provided by Neon Auth. Sign-up requires email verification. The user enters the emailed one-time code in the application, and can request another code if necessary. Google and other social sign-in providers are not configured.

## Database and authorization

Workspace data is stored in Neon PostgreSQL. RLS policies and restricted database functions enforce workspace membership and privileged operations. Never expose database owner credentials in client-side code.

## Synchronization

The client synchronizes accounting records with Neon and polls for cross-device changes. Stale writes must be surfaced as conflicts. A failed backup must not be reported as a failed accounting write.

## Validation

Run:

```bash
pnpm check
pnpm build
```

The project is not end-to-end encrypted. Do not describe hosted records as zero-knowledge data.
