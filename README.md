# VaultKey

A private password manager and generator that runs in your browser as an installable app (PWA) on phone and desktop.
Everything is encrypted on your device before it is saved. There is no account and no server: the host only delivers the app's files.

**Status: VaultKey 1.0.0-beta.3 — public beta, not independently audited.** Automated checks pass at this revision (counts are recorded in [docs/RELEASE.md](docs/RELEASE.md) and the release report). No "audited" claim is made. Do not store anything you cannot afford to lose or have exposed yet; review the documented limitations before relying on it for anything important.

> **Beta notice**
> - This is a beta release and it has **not** had an independent security audit. Tests and audits are not a substitute for one.
> - **Recovery is yours alone:** if you lose **both** your master password and your recovery key, the vault **cannot** be recovered. There is no server-side reset.
> - Some behavior needs real-device verification (passkeys/biometrics, iOS PWA, cloud-folder providers, background reminders). See [compatibility](docs/COMPATIBILITY.md) and the [QA checklist](docs/QA_CHECKLIST.md).
> - Security policy and disclosure: [SECURITY.md](SECURITY.md). Threat model: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

**Beta address (temporary):** VaultKey is currently served from a free `<project>.pages.dev` address. That address may change when the final domain is ready. Use fake data only, and keep an up-to-date encrypted backup of anything you would miss. Storage and passkeys are bound to the exact origin, so moving addresses means restoring from a backup and turning device unlock on again. See [docs/DOMAIN_MIGRATION.md](docs/DOMAIN_MIGRATION.md). The app never hard-codes an origin: the WebAuthn RP ID, manifest scope and asset paths all derive from the address you opened.

## Features
- Password generator (8-128 characters, upper/lower/digits/symbols, no look-alikes, passphrases) with an exact strength meter. Uses `crypto.getRandomValues`.
- Strength check for passwords you already use (pattern-aware; for passwords over 100 characters the rating covers only the first 100 and may understate the true strength), and a hash tool (SHA-256/512, bcrypt, Argon2id) that is clearly a utility, not how your vault is stored.
- Vault for logins, secure notes, cards, identities and Wi-Fi, with extra fields, tags, categories, favorites, filters and encrypted password history. Values are hidden until asked for; copied ones are cleared after a time you choose.
- Quick find from any screen (Ctrl K or ⌘K), and Password health: weak, reused and missing passwords, worked out locally.
- Rotation reminders: per-entry interval, Due soon / Overdue lists, suggested new password from the entry's own settings that you confirm before it replaces the old one.
- Master password (Argon2id), AES-256-GCM encryption, recovery key, change password, new recovery key, new vault key, optional unlock with fingerprint / face / device PIN.
- Encrypted backup files, restore on a new device, sync through a file in your own cloud folder (Chrome and Edge on a computer), and opt-in scheduled backups to that file while the app is open, with a local-only status panel for the last backup, next backup, and last scheduled result.
- Works offline. Installs on phone and desktop. Locks after inactivity, after a longest session time, and when closed. Dark and light mode. Built for WCAG 2.2 AA (verified via axe on desktop and 360 px phone, light and dark).

## Supported browsers
- **Chromium (Chrome/Edge)** on desktop and Android: full feature set, including folder/cloud-folder sync and scheduled backups on supported desktops.
- **Firefox (modern)** and **Safari (macOS/iOS/iPadOS, modern)**: core vault, offline and install; manual backup/merge instead of folder sync.
- **Passkeys / biometric unlock** depend on the platform authenticator and are expected to work only where WebAuthn PRF is supported.
- Details and expected behavior: [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md).

## Known limitations (beta)
- **Not independently audited.** Do not rely on it yet for secrets you cannot afford to lose.
- **No account recovery.** Losing both the master password and the recovery key means permanent data loss.
- **Background reminders** depend on browser execution limits and may not fire when the app is closed or the device is asleep.
- **Real-device QA pending** for passkeys/biometrics hardware, iOS PWA behavior, cloud-folder providers, and offline/background timing.
- **Origin-bound:** data and passkeys belong to the exact web address; changing domains starts from nothing (restore from a backup file).
- **The CSV export is not encrypted.** It is for moving to another manager and asks for the master password. Backups and sync files are always encrypted.
- **No autofill.** There is no browser extension.
- **One-time codes need the setup key as text.** VaultKey has no access to the camera, so it cannot scan a QR code. Steam codes and counter-based codes are kept but not shown.
- **Update every synced device.** 1.0.0-beta.2 and earlier drop item types and extra fields when they save such an item.

## Quick start (Windows PowerShell, macOS, Linux)
Requires Node.js 22.12+ (Vite 7 / Vitest 4; Node 20 is no longer supported). Run the commands one at a time. (Older Windows PowerShell does not understand `&&`.)

```powershell
npm install
npm run dev
```

Open the address it prints. The development server does not enforce the security policy and does not install the offline app. To try the real thing:

```powershell
npm run build
npm run preview
```

then open http://localhost:4173.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve `dist/` with the real security headers |
| `npm run checksums` | Write a SHA-256 list of every file in `dist/` to `SHA256SUMS.txt` |
| `npm run lint` | ESLint (also forbids `console`, so secrets cannot be logged by accident) |
| `npm run lint:actions` | Verifies that every GitHub Actions `uses:` reference is pinned to a commit SHA |
| `npm run typecheck` | TypeScript for the app, service worker, and config |
| `npm test` | Unit tests (Vitest) |
| `npx playwright install chromium` | One-time browser download for the browser tests |
| `npm run test:e2e` | Builds, serves, and runs the browser tests at desktop and 360 px phone size, including WCAG 2.2 A/AA accessibility scans |
| `npm run audit:prod` | Dependency audit of what ships to users (fails on high/critical) |
| `npm audit` | Full audit including dev/build tooling (0 vulnerabilities at 2026-12-05; re-run before release) |

## Deploy
VaultKey is static files. Build, then upload `dist/`. The full guide is
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Cloudflare Pages); the release
checklist is [docs/RELEASE.md](docs/RELEASE.md).

```powershell
npm run build
```

1. **Use a host that applies custom HTTP headers.** The build writes `dist/_headers`, which Netlify and Cloudflare Pages read automatically. It contains the strict Content Security Policy and other headers. Some of them (for example `frame-ancestors`) only work as real HTTP headers, so **GitHub Pages is not suitable**: it cannot set them.
2. **Serve over HTTPS only.** The service worker, encryption and passkeys need a secure context (localhost is exempt for testing).
3. **Self-hosting (nginx, Apache, ...):** copy each header from `dist/_headers` into your server config, and serve `index.html` for unknown paths. Example for nginx:
   ```nginx
   location / {
     try_files $uri /index.html;
     add_header Content-Security-Policy "<copy the value from dist/_headers>" always;
     add_header Referrer-Policy "no-referrer" always;
     add_header X-Content-Type-Options "nosniff" always;
     add_header Strict-Transport-Security "max-age=31536000" always;
     add_header Cross-Origin-Opener-Policy "same-origin" always;
   }
   location = /sw.js { add_header Cache-Control "no-cache"; }
   ```
4. **Beta address vs final address.** The beta may run on the free `<project>.pages.dev` address; it is temporary and may change. Saved data and passkeys belong to the exact web address, so a move means restoring from an encrypted backup (see [docs/DOMAIN_MIGRATION.md](docs/DOMAIN_MIGRATION.md)). The app does not hard-code any origin, so the same build works on any host.
5. **Updating:** deploy the new build. People see "A new version of VaultKey is ready" and restart when they choose (this locks the vault). Never serve an old `sw.js` from a long-lived cache.
6. **Verify the live headers**, not just the build:
   ```powershell
   npm run check:headers -- --url https://your-domain.example
   ```
   It compares the deployed headers with the built `dist/_headers`, checks the
   HTTPS redirect, and confirms `sw.js`/`index.html` are not cached. The same
   check is available as **Actions → Live security headers**. Also record a
   securityheaders.com / Mozilla Observatory grade and run Lighthouse.

## Project layout
```
src/crypto/      key derivation, encryption, wrapping, recovery key, rotation (the only code that touches keys)
src/generator/   random numbers, password and passphrase generation, strength
src/vault/       entries, search, session (holds the unlocked key), storage
src/reminders/   due-date arithmetic, suggestions, notifications
src/sync/        backup file format, merge, sync, restore
src/unlock/      unlock with this device (WebAuthn PRF)
src/pwa/         install, updates, persistent storage, closed-app reminders
src/ui/          screens and components
src/sw.ts        service worker
src/site/        styles and script of the public pages
about/ privacy/ terms/   the public pages
marketing/       screenshots, banners and launch texts
tests/unit/      Vitest      tests/e2e/   Playwright (+ axe accessibility)
docs/            architecture, threat model, QA checklist, automation limits, compatibility, import/export, user guide, milestones, testing
```

## Documentation
- [Product audit](docs/PRODUCT_AUDIT.md): what was found, fixed and measured for this version, and what is still open.
- [Launch kit](marketing/README.md): images and texts for a launch, for the owner to publish.
- [Security policy](SECURITY.md): beta status, private disclosure and scope.
- [Threat model](docs/THREAT_MODEL.md): assets, attackers, and verified mitigations.
- [Self-audit](docs/SELF_AUDIT.md): read-only crypto review and its residual risks.
- [QA checklist](docs/QA_CHECKLIST.md): manual beta checklist and release sign-off.
- [Deployment](docs/DEPLOYMENT.md): Cloudflare Pages setup, headers, caching, rollback.
- [Release process](docs/RELEASE.md): gates, tagging, release notes and hotfixes.
- [User guide](docs/USER_GUIDE.md): installing on phone and desktop, everyday use, backups, recovery.
- [Architecture](docs/ARCHITECTURE.md): layers, key hierarchy, data model, encryption flow.
- [Automation limitations](docs/AUTOMATION_LIMITATIONS.md): why automation flags are notes only and never change a provider password.
- [Compatibility](docs/COMPATIBILITY.md): supported browsers and platforms.
- [Import/export](docs/IMPORT_EXPORT.md): backup and sync file formats.
- [Password history](docs/PASSWORD_HISTORY.md): how old passwords are stored.
- [Testing](docs/TESTING.md): how the automated checks are run.
- [Milestones](docs/MILESTONES.md): how it was built.

## Security in one paragraph
Your master password is stretched with Argon2id (64 MiB, 3 passes) and split into two independent values: one verifies the password, the other unlocks a random
256-bit vault key. That key encrypts every entry with AES-256-GCM, with each entry's id and the vault id bound in so entries cannot be moved or swapped. The vault key is also
stored locked under a random 256-bit recovery key. The unlocked key is a non-extractable browser key held only in memory. Vault data is never sent anywhere. CSP
restricts all connections to the same origin, and where Trusted Types are supported it requires script URLs to pass a narrow local-only policy; there is no breach-check service and no external request capability. Repeated wrong master-password attempts are slowed locally, without storing attempt state. The header policy lives in `security-headers.ts`.
