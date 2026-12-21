# Deploy

## Production hosting

The production web app is hosted on Cloudflare Pages at https://aleppo-center-cash.pages.dev/ and is connected to the `main` branch of this repository.

- Build command: `corepack enable && corepack prepare pnpm@10.4.1 --activate && pnpm install --no-frozen-lockfile && pnpm exec vite build`
- Output directory: `dist/public`
- Public build variables: `VITE_NEON_DATABASE_URL` and `VITE_NEON_AUTH_URL` (Neon endpoints; not secrets).
- Cloudflare Pages automatically deploys changes pushed to `main`.

The Android APK, Electron Windows app, and Tauri portable Windows app load this production URL in their WebView. UI and application logic updates therefore reach installed clients on their next page load/reload. Native bridge, permissions, and operating-system integration changes still require a new installer/APK.

## Build and test

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Do not put a database owner password, private API key, or other server secret in a Vite variable.

## Neon production checklist

- Neon Auth is configured for email/password sign-up and email verification.
- Trusted origins include the production Pages domain.
- RLS is enabled on workspace-scoped tables.
- Active workspace members can read, create, update, and delete accounting records.
- A non-member cannot read another workspace.
- Cross-device synchronization and conflict handling are tested with two authenticated accounts.
- Export and test restoration of critical data before relying on the system operationally.

## Release checklist

- `pnpm check` passes.
- `pnpm build` passes.
- No secrets or production exports are committed.
- Owner and Member can sign in separately.
- A stale payment update is surfaced as a conflict.
- The Arabic RTL shell is readable on mobile.
- The application does not claim to be E2EE.

## Rollback

Use Git history for source rollback. For database changes, add a reviewed forward or rollback migration; do not edit production tables manually without recording the change. Keep exports outside Git and protect them separately.
