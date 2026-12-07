# Deployment Guide

VaultKey is a static, client-side app. The host serves files and **never sees
vault data or keys** — all cryptography runs in the browser. There is no
backend, no database and no server-side secret to configure.

**Chosen host: Cloudflare Pages.** Netlify is a drop-in alternative (§9).
GitHub Pages is **not suitable**: it cannot send the real `frame-ancestors`
header the app requires.

## 1. What gets deployed

`npm run build` writes `dist/`:

| Output | Notes |
|---|---|
| `index.html`, `assets/*` | Hashed, immutable static assets. |
| `sw.js`, `manifest.webmanifest` | PWA service worker and manifest. |
| `_headers` | The security headers, generated from `security-headers.ts`. |
| icons, `favicon.svg`, `robots.txt` | Static files. |

`dist/` is git-ignored and must be rebuilt from the tagged commit. Never deploy
an untagged local build.

There are **no environment variables or secrets** the app needs at runtime.

## 2. Prerequisites (owner)

- A Cloudflare account with **2FA enabled** and as few members as possible.
- The repository connected (Cloudflare needs read access to the repo).
- A **final domain** decided before launch. Storage (IndexedDB) and passkeys are
  bound to the exact origin; changing domains later starts every user from
  nothing. Record the chosen URL in `README.md` and `SECURITY.md`.

## 3. Cloudflare Pages setup (Git integration)

1. **Workers & Pages → Create → Pages → Connect to Git**, pick the repository.
2. Project name: `vaultkey` (must match `wrangler.toml`).
3. Production branch: `main`.
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Root directory: `/` (repository root).
7. Framework preset: **None**.
8. Build environment variable: `NODE_VERSION=22`. The v3 build image defaults to
   Node 22.23.4, but pinning it keeps the build reproducible. Do not rely on
   `engines` detection — the v3 image does not read it.
9. Deploy.

`wrangler.toml` in the repo is the source of truth for the project name, output
directory and compatibility date. Once it is present, Cloudflare treats it as
authoritative; do not also edit those fields in the dashboard.

### Direct upload (optional)

```powershell
npm run build
npx wrangler pages deploy dist --project-name vaultkey
```

## 4. Custom domain, HTTPS and HSTS

1. Add the custom domain in **Pages → Custom domains** and let Cloudflare issue
   the certificate.
2. Turn on **Always Use HTTPS** for the zone.
3. The app itself sends `Strict-Transport-Security: max-age=31536000`. It does
   **not** send `includeSubDomains` or `preload`; add those only after you are
   sure every subdomain is HTTPS-only.
4. Pick one canonical host (apex or `www`) and redirect the other, so passkeys
   and stored data are not split across two origins.
5. Update the canonical URL placeholders in `README.md` and `SECURITY.md` (and
   the reporting email in `SECURITY.md`) before announcing the beta.

## 5. Headers and caching

`security-headers.ts` is the single source of truth. The build emits it to
`dist/_headers`, which Cloudflare Pages applies as real HTTP headers:

| Header | Value |
|---|---|
| `Content-Security-Policy` | `default-src 'none'`; `script-src 'self' 'wasm-unsafe-eval'`; `connect-src 'self'`; `frame-ancestors 'none'`; `object-src 'none'`; Trusted Types required |
| `Referrer-Policy` | `no-referrer` |
| `X-Content-Type-Options` | `nosniff` |
| `Permissions-Policy` | camera, microphone, geolocation, payment, USB, serial, Bluetooth, HID all disabled |
| `Strict-Transport-Security` | `max-age=31536000` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

Cache rules emitted in `_headers`:

- `/`, `/index.html`, `/sw.js` → `Cache-Control: no-cache` (so updates are seen
  and an old service worker is never pinned).
- `/assets/*` → `public, max-age=31536000, immutable` (content-hashed).

The app has **no client-side URL routing** (screens are in-page state), so no
SPA `_redirects`/fallback rule is needed.

Do not edit `dist/_headers` by hand: it is regenerated on every build.

## 6. Verifying headers (CI + post-deploy)

**In CI.** The `verify` job builds and runs:

```powershell
npm run check:headers:file
```

This validates `dist/_headers` against independent invariants (CSP directives,
HSTS, nosniff, cache rules) so a hand-edited or broken header file fails CI.

**After a deployment.** Run the live check against the real URL:

```powershell
npm run check:headers -- --url https://your-domain.example
```

It fetches the site, compares every header with the freshly built `_headers`,
checks that `/index.html` and `/sw.js` are not cached, and that plain HTTP
redirects to HTTPS. It exits non-zero on any drift.

The same check runs from **Actions → Live security headers → Run workflow**,
which asks for the URL. The URL is passed through an environment variable, never
interpolated into a shell command.

## 7. Post-deploy checklist (record the results)

- [ ] `npm run check:headers -- --url …` passes.
- [ ] `http://` redirects to `https://`; the certificate is valid.
- [ ] securityheaders.com / Mozilla Observatory grade recorded: `____`.
- [ ] No CSP or Trusted Types violations in the console on first load.
- [ ] PWA installs; it launches offline; unlocking works offline.
- [ ] A new deployment shows the update prompt, and restarting keeps the vault.
- [ ] Passkey registration and unlock work on a real device **at this origin**.
- [ ] Recovery-key unlock works and shows the reuse warning.
- [ ] Lighthouse: Performance `__`, Accessibility `__`, Best Practices `__`,
      installable PWA `__`.
- [ ] The canonical URL matches the one documented in `README.md`.
- [ ] Run the manual QA matrix in [QA_CHECKLIST.md](QA_CHECKLIST.md).

## 8. Updating and rollback

**Update.** Deploy the new build from `main`. Users see "A new version of
VaultKey is ready" and restart when they choose; restarting locks the vault.
Never serve `sw.js` from a long-lived cache.

**Rollback.** In Cloudflare Pages → Deployments, choose the previous good
deployment and roll back. Then:

1. Confirm `sw.js` is served with `no-cache` (the check in §6 covers this).
2. Run the live header check again.
3. Tell users an update is available; do not assume their open tabs updated.

Rolling back the app does **not** migrate vault data — the file format is
unchanged across these releases, so old and new builds read the same vault.

## 9. Netlify alternative

1. New site → connect the repository.
2. Build command `npm run build`; publish directory `dist`.
3. Set `NODE_VERSION=22` in the build environment.
4. Netlify reads `dist/_headers` the same way.
5. Repeat the checks in §6–§7.

## 10. Self-hosting

If you serve `dist/` yourself (nginx, Apache, Caddy):

- Copy every header from `dist/_headers` into the server config and send them on
  **all** responses, including errors.
- Serve `sw.js` and `index.html` with `no-cache`.
- Serve over HTTPS; the service worker, Web Crypto and passkeys require a
  secure context (localhost is exempt for testing only).
- Keep the same origin permanently.

See the nginx sketch in [README.md](../README.md#deploy).

## 11. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `frame-ancestors` ignored | Headers are being set by a `<meta>` tag or the host strips them. Use a host that applies `_headers`. |
| CSP blocks WebAssembly | `script-src` lost `'wasm-unsafe-eval'`. Do not add `'unsafe-eval'`. |
| Old version keeps loading | `sw.js` or `index.html` is cached. Restore the `no-cache` rules and redeploy. |
| Passkey fails after deploy | The origin changed. Passkeys are bound to the exact domain. |
| Offline stops working | The service worker failed to install; check that `sw.js` is same-origin and not blocked by CSP. |
| Build fails on Node version | Set `NODE_VERSION=22` (the app requires Node ≥ 22.12.0). |

## 12. Owner-only manual steps

These cannot be done from the repository:

- [ ] Enable 2FA on the Cloudflare account; limit members.
- [ ] Choose and configure the permanent domain; update the canonical URL.
- [ ] Replace `<YOUR-SECURITY-EMAIL>` in `SECURITY.md`.
- [ ] Turn on Always Use HTTPS and confirm the certificate.
- [ ] Enable branch protection on `main` (no force-push, required CI).
- [ ] Record the first post-deploy header check and QA results.
