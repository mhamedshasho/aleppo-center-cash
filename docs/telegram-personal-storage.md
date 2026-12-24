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

## Server authentication boundary

- The browser obtains the short-lived Managed Better Auth access token from the existing Neon session and sends it as `Authorization: Bearer <token>` to same-origin `/api/telegram/*` routes.
- `server/neonAuth.ts` verifies the EdDSA JWT signature against `${NEON_AUTH_URL}/.well-known/jwks.json`, checks the issuer, expiry, activation time, and subject, then exposes only the verified `sub` as the authenticated app user ID.
- Never accept an app user ID supplied in the request body as proof of identity. Route handlers must use the ID returned by `getAuthenticatedUserId()`.
- The browser may initiate a Telegram connection and submit the one-time verification code, but the server must validate the signed-in Neon session on every request.
- Telegram StringSession values are encrypted with AES-256-GCM before database persistence. The encryption key remains in server environment secrets.
- The private session table is not granted to `authenticated` or `anon`; browser clients can only read their own non-secret row in `public.telegram_storage_connections`.
- Banknote records are owner-scoped by RLS. A workspace member must not be able to read another user's banknote records or Telegram photo references.
- The front and back image uploads must be sent to the connected user's Telegram account. Neon stores only metadata and message/file references.

## Current implementation boundary

The database schema, AES-GCM helper, Neon JWT verification middleware, and same-origin authenticated API client are prepared. The live MTProto login/upload API still requires a private Neon PostgreSQL connection and the Telegram MTProto client; do not enable a connect button or report a Telegram account as connected until the login and upload round-trip are implemented and tested.


### Neon JWT verification

The server validates the EdDSA signature using `${NEON_AUTH_URL}/.well-known/jwks.json` and requires both the JWT `iss` and `aud` claims to equal the origin of `NEON_AUTH_URL`, in accordance with Neon's Managed Better Auth JWT documentation.
