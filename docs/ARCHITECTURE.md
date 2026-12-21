# Architecture

## Product boundary

Aleppo Center Cash is a cloud accounting workspace for a small shop. It supports individual sign-in, shared workspaces, customer accounts, **له / عليه** movements, separate SYP/USD balances, activity history, reports, and recovery backups.

## Runtime

```text
React + TypeScript
       |
       +-- Neon Auth (email/password + email verification)
       |
       +-- Neon PostgreSQL / Data API
       |      +-- Row Level Security
       |      +-- workspace and accounting RPCs
       |
       +-- client-side polling for cross-device updates
```

Neon is the active authentication and database provider. The application does not require Supabase, a Supabase URL, a Supabase API key, or Supabase Edge Functions.

The browser is a synchronization client. PostgreSQL is the accounting source of truth. Accounting writes require an active internet connection.

## Data model

Core tables: `workspaces`, `profiles`, `workspace_members`, `accounts`, `payments`, and `audit_log`.

Every accounting record belongs to a workspace. Money is stored with an explicit currency: `SYP` or `USD`. Payment semantics are `credit` = **له** and `debit` = **عليه**.

## Synchronization

The client reads and writes cloud data through Neon Data API and database functions. Cross-device updates are detected using periodic polling. The client must surface transient synchronization failures rather than silently treating them as successful writes.

## Authentication and authorization

Neon Auth manages user identity and email verification. PostgreSQL RLS and workspace membership checks enforce data access. Privileged workspace operations execute through restricted database functions.

## Backup and restoration

Cloud snapshots and restoration operations are implemented as Neon database functions. Portable restoration files are encrypted in the browser with AES-GCM and PBKDF2-SHA-256. Dropbox, when configured, is an off-site destination and not the primary database.

## Security

This system is not E2EE. Neon database administrators and authorized backend operations can access hosted records. Never expose database owner credentials or private secrets in client-side environment variables.

## Deployment

The frontend is built with Vite. Web hosting is independent of the database provider and can be configured separately if a hosted web version is needed. Android and Windows desktop builds are produced from the same application source. Neon hosts authentication and PostgreSQL. Required public build-time settings are `VITE_NEON_DATABASE_URL` and `VITE_NEON_AUTH_URL`.

Every production change should pass:

```bash
pnpm check
pnpm build
```
