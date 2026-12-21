# Deploy

## Build

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Configure the public build-time variables:

- `VITE_NEON_DATABASE_URL`: Neon Data API endpoint for the application database.
- `VITE_NEON_AUTH_URL`: Neon Auth endpoint.

Do not put a database owner password, private API key, or other server secret in a Vite variable.

## Hosting

Deploy the Vite application using the repository's configured build command and output directory. Neon is the authentication and database provider; no legacy database provider project or legacy database provider environment variables are required.

## Neon production checklist

- Confirm the Neon project and production branch.
- Enable Neon Auth email/password sign-up and email verification.
- Verify trusted origins for every deployed web origin.
- Confirm RLS is enabled on all workspace-scoped tables.
- Test workspace membership and owner permissions with separate accounts.
- Test cross-device synchronization and conflict handling.
- Export and test restoration of critical data before relying on the system operationally.

## Release checklist

- `pnpm check` passes.
- `pnpm build` passes.
- No secrets or production exports are committed.
- Owner and Member can sign in separately.
- A non-member cannot read another workspace.
- A stale payment update is surfaced as a conflict.
- The Arabic RTL shell is readable on mobile.
- The application does not claim to be E2EE.

## Rollback

Use Git history for source rollback. For database changes, add a reviewed forward or rollback migration; do not edit production tables manually without recording the change. Keep exports outside Git and protect them separately.
