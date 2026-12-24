# Telegram personal storage — server prerequisites

The Telegram integration uses **each signed-in app user's own Telegram account** through MTProto. It does not use a bot or a company-owned Telegram account.

## Required server-only environment variables

- `TELEGRAM_API_ID` — Telegram application API ID.
- `TELEGRAM_API_HASH` — Telegram application API hash.
- `TELEGRAM_SESSION_ENCRYPTION_KEY` — base64-encoded 32-byte AES-256-GCM key.
- `DATABASE_URL` — private Neon PostgreSQL connection string for server-side access to the non-exposed `private.telegram_storage_sessions` table.
- `NEON_AUTH_URL` — Neon Better Auth endpoint used by the server to validate the current app session.

Never use `VITE_` prefixes for these values. Never expose them to client bundles, logs, or error messages.

Generate an encryption key with:

```bash
openssl rand -base64 32
```

## Security boundaries

- The browser may initiate a Telegram connection and submit the one-time verification code, but the server must validate the signed-in Neon session on every request.
- Telegram StringSession values are encrypted with AES-256-GCM before database persistence. The encryption key remains in server environment secrets.
- The private session table is not granted to `authenticated` or `anon`; browser clients can only read their own non-secret row in `public.telegram_storage_connections`.
- Banknote records are owner-scoped by RLS. A workspace member must not be able to read another user's banknote records or Telegram photo references.
- The front and back image uploads must be sent to the connected user's Telegram account. Neon stores only metadata and message/file references.

## Current implementation boundary

The database schema and encryption helper are prepared. The live MTProto login/upload API still requires server-side Neon session verification and a direct Neon database connection; do not enable a connect button or report a Telegram account as connected until those checks and the upload round-trip are implemented and tested.
