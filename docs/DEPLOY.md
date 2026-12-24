# Deployment

## Production hosting — GitHub Pages

The production web app is hosted directly from this repository using GitHub Pages:

https://mhamedshasho.github.io/aleppo-center-cash/

The `.github/workflows/deploy-pages.yml` workflow builds the Vite app from `main` and deploys `dist/public` to GitHub Pages. No third-party hosting provider is required.

- Build command: `pnpm exec vite build`
- Output directory: `dist/public`
- Vite base path: `/aleppo-center-cash/`
- Public build variables: `VITE_NEON_DATABASE_URL` and `VITE_NEON_AUTH_URL` (Neon endpoints; not secrets).
- A `404.html` copy of the app entry point preserves client-side routing on GitHub Pages.

The Android Capacitor APK and Electron Windows app load this GitHub Pages URL. Web UI and application logic updates are delivered on the next page load/reload. Native bridge, permissions, and operating-system integration changes still require a new installer/APK.

## Automated Android and Windows releases

The `.github/workflows/build-apps.yml` workflow builds:

- Android debug APK (installable, signed with the standard Android debug key).
- Windows x64 NSIS installer.
- Windows x64 portable executable.

It runs on pushes to `main` and can also be started manually from the Actions tab. After successful builds it publishes a GitHub Release. Stable download URLs are:

- Android: `https://github.com/mhamedshasho/aleppo-center-cash/releases/latest/download/Aleppo-Center-Cash-Android.apk`
- Windows installer: `https://github.com/mhamedshasho/aleppo-center-cash/releases/latest/download/Aleppo-Center-Cash-Setup.exe`
- Windows portable: `https://github.com/mhamedshasho/aleppo-center-cash/releases/latest/download/Aleppo-Center-Cash-Portable.exe`

The first successful workflow run creates the first release with all three files. The Android APK is a debug-signed distribution build, not a Play Store signing configuration. For Play Store publishing, configure a protected upload keystore and signing secrets separately.


## Build and test

```bash
pnpm install --no-frozen-lockfile
pnpm check
pnpm exec vite build
```

Do not put a database owner password, private API key, or other server secret in a Vite variable.

## Neon production checklist

- Neon Auth is configured for email/password sign-up and email verification.
- Trusted origins include `https://mhamedshasho.github.io`.
- Neon Data API CORS allows the same GitHub Pages origin.
- RLS is enabled on workspace-scoped tables.
- Active workspace members can read, create, update, and delete accounting records.
- A non-member cannot read another workspace.
- Cross-device synchronization and conflict handling are tested with two authenticated accounts.
- Export and test restoration of critical data before relying on the system operationally.

## Release checklist

- `pnpm check` passes.
- `pnpm exec vite build` passes.
- No secrets or production exports are committed.
- Owner and Member can sign in separately.
- A stale payment update is surfaced as a conflict.
- The Arabic RTL shell is readable on mobile.
- The application does not claim to be E2EE.

## Rollback

Use Git history for source rollback. For database changes, add a reviewed forward or rollback migration; do not edit production tables manually without recording the change. Keep exports outside Git and protect them separately.
