# Resumint: split marketing site and application across domains

Both Vercel projects can use this same GitHub repository and the same repository root. They must build with different environment variables. The frontend reads `VITE_APP_MODE` at build time.

## Vercel project: public website

- Git repository: `Smartnaka/Resumint`
- Root Directory: repository root (`./`; do not select a subfolder)
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Production Environment Variable: `VITE_APP_MODE=marketing`
- Production Environment Variable: `VITE_APP_ORIGIN=https://app.resumint.cv`
- Domain: `resumint.cv`

This build serves the public landing page, Features, and Templates. Sign-in, registration, and workspace actions are sent to the application domain.

## Vercel project: authenticated application

- Git repository: `Smartnaka/Resumint`
- Root Directory: repository root (`./`; do not select a subfolder)
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Production Environment Variable: `VITE_APP_MODE=app`
- Domain: `app.resumint.cv`

This build sends the root URL to the dashboard for signed-in users or the sign-in page for signed-out users. Public marketing pages are not served from this host.

## Important

1. Set each variable in the correct Vercel project's Settings → Environment Variables.
2. Apply the variables to Production (and Preview too if you want previews to use the same mode).
3. Redeploy both projects after changing the variables. Vite embeds `VITE_*` values into the build; changing a setting does not change an already-built deployment.
4. Keep both projects connected to the same production branch.
5. Keep the existing API hosting and Firebase configuration intact. This split changes frontend routing only; it does not deploy the Express server or move API hosting.
6. The app currently calls AI endpoints using relative `/api/...` URLs. Confirm the Express API is reachable from `app.resumint.cv` before considering the split complete. If the API is hosted on a separate service/domain, configure a deliberate API base URL and matching CORS allowlist rather than relying on the old domain.

Vercel supports multiple projects connected to one Git repository; each project can use its own build settings and environment variables.
