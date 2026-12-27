# VaultKey

A private password manager and generator for Windows. Everything is encrypted before it is saved on your computer.
There is no account and no server, and the program makes no internet connections.

**Status: VaultKey 1.0.0-beta.3 — public beta, not independently audited.** Automated checks pass at this revision (counts are recorded in [docs/RELEASE.md](docs/RELEASE.md) and the release report). No "audited" claim is made. Do not store anything you cannot afford to lose or have exposed yet; review the documented limitations before relying on it for anything important.

> **Beta notice**
> - This is a beta release and it has **not** had an independent security audit. Tests and audits are not a substitute for one.
> - **Recovery is yours alone:** if you lose **both** your master password and your recovery key, the vault **cannot** be recovered. There is no server-side reset.
> - Some behavior needs real-device verification (Windows Hello, cloud-folder providers). See [compatibility](docs/COMPATIBILITY.md) and the [QA checklist](docs/QA_CHECKLIST.md).
> - Security policy and disclosure: [SECURITY.md](SECURITY.md). Threat model: [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md).

## Get it
VaultKey comes as two files, and you need only one. Both hold the same program:

| File | For |
|---|---|
| `VaultKey-Setup-<version>.exe` | Installs VaultKey for your Windows account, with an entry in the Start menu |
| `VaultKey-<version>-portable.exe` | Starts without installing anything |

- For Windows 10 and 11, 64-bit. Download it only from this project's Releases page. **No version for Windows has been released yet.**
- **Windows will say "unknown publisher"**, because the beta has no paid signing certificate. Compare the file with the checksum listed on the release before you choose *More info → Run anyway*.
- Your vault is in `%APPDATA%\VaultKey`, for both files. The program without installation does not keep it on a USB stick.
- Uninstalling keeps that folder. To remove your data as well, use *Settings → Erase all data* first.
- VaultKey does not look for updates. Install a newer version over the old one; the vault stays.
- Before you make a vault, VaultKey asks you to confirm your age and agree to the terms. Both texts are in the program.

## Features
- Password generator (8-128 characters, upper/lower/digits/symbols, no look-alikes, passphrases) with an exact strength meter. Uses `crypto.getRandomValues`.
- Strength check for passwords you already use (pattern-aware; for passwords over 100 characters the rating covers only the first 100 and may understate the true strength), and a hash tool (SHA-256/512, bcrypt, Argon2id) that is clearly a utility, not how your vault is stored.
- Vault for logins, secure notes, cards, identities and Wi-Fi, with extra fields, tags, categories, favorites, filters and encrypted password history. Values are hidden until asked for; copied ones are cleared after a time you choose.
- Quick find from any screen (Ctrl K or ⌘K), and Password health: weak, reused and missing passwords, worked out locally.
- Rotation reminders: per-entry interval, Due soon / Overdue lists, suggested new password from the entry's own settings that you confirm before it replaces the old one.
- Master password (Argon2id), AES-256-GCM encryption, recovery key, change password, new recovery key, new vault key, optional unlock with fingerprint / face / device PIN.
- Encrypted backup files, restore on a new device, sync through a file in your own cloud folder and opt-in scheduled backups to that file while the app is open, with a local-only status panel for the last backup, next backup, and last scheduled result.
- Never goes online. Locks after inactivity, after a longest session time, when Windows locks or sleeps, and when closed. One look: dark emerald. Built for WCAG 2.2 AA (checked with axe at computer and phone width).

## Known limitations (beta)
- **Not independently audited.** Do not rely on it yet for secrets you cannot afford to lose.
- **No account recovery.** Losing both the master password and the recovery key means permanent data loss.
- **Not signed.** Windows shows a warning at the first start.
- **Windows only.** There is no version for phones, Mac or Linux.
- **Reminders** only appear while VaultKey is open.
- **Still to be tested on real computers:** Windows Hello and cloud folders.
- **The CSV export is not encrypted.** It is for moving to another manager and asks for the master password. Backups and sync files are always encrypted.
- **No autofill.** There is no browser extension.
- **One-time codes need the setup key as text.** VaultKey has no access to the camera, so it cannot scan a QR code. Steam codes and counter-based codes are kept but not shown.
- **Update every synced device.** 1.0.0-beta.2 and earlier drop item types and extra fields when they save such an item.

## Build it yourself
Requires Node.js 22.12+. Run the commands one at a time. (Older Windows PowerShell does not understand `&&`.)

```powershell
npm install
npm --prefix desktop install
npm run desktop:start
```

This opens VaultKey in its window. To make the two `.exe` files in `desktop/dist/`, on Windows:

```powershell
npm run desktop:dist
```

For quick work on the screens, `npm run dev` shows the same app in a browser.

## Scripts
| Command | What it does |
|---|---|
| `npm run desktop:start` | Build the app and open it in its window |
| `npm run desktop:dist` | Build the installer and the program without installation (on Windows) |
| `npm run test:desktop` | Tests of the program itself; run `npm run desktop:page` first |
| `npm run dev` | The screens in a browser, for development |
| `npm run build` | Type-check and build the web version to `dist/`, which the browser tests use |
| `npm run preview` | Serve `dist/` with the real security headers |
| `npm run lint` | ESLint (also forbids `console`, so secrets cannot be logged by accident) |
| `npm run lint:actions` | Verifies that every GitHub Actions `uses:` reference is pinned to a commit SHA |
| `npm run typecheck` | TypeScript for the app, service worker, and config |
| `npm test` | Unit tests (Vitest) |
| `npx playwright install chromium` | One-time browser download for the browser tests |
| `npm run test:e2e` | Builds, serves, and runs the browser tests at desktop and 360 px phone size, including WCAG 2.2 A/AA accessibility scans |
| `npm run audit:prod` | Dependency audit of what ships to users (fails on high/critical) |
| `npm audit` | Full audit including dev/build tooling (0 vulnerabilities at 2026-12-05; re-run before release) |

## Release
Nothing is published automatically. The checklist is [docs/RELEASE.md](docs/RELEASE.md).

VaultKey is not offered as a website. The code can still be built as one, which the browser tests need; what a host
would have to do is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Project layout
```
desktop/         the Windows program: its window, its safety rules and how it is packed
src/crypto/      key derivation, encryption, wrapping, recovery key, rotation (the only code that touches keys)
src/generator/   random numbers, password and passphrase generation, strength
src/vault/       entries, search, session (holds the unlocked key), storage
src/reminders/   due-date arithmetic, suggestions, notifications
src/sync/        backup file format, merge, sync, restore
src/unlock/      unlock with this device (WebAuthn PRF)
src/legal.ts     terms and privacy notice
src/pwa/         web version only: install, updates, persistent storage
src/ui/          screens and components
src/sw.ts, src/site/, about/ privacy/ terms/   web version only
marketing/       screenshots, banners and launch texts
tests/unit/      Vitest      tests/e2e/   Playwright (+ axe accessibility)      tests/desktop/   the Windows program
docs/            architecture, threat model, QA checklist, automation limits, compatibility, import/export, user guide, milestones, testing
```

## Documentation
- [Product audit](docs/PRODUCT_AUDIT.md): what was found, fixed and measured for this version, and what is still open.
- [Launch kit](marketing/README.md): images and texts for a launch, for the owner to publish.
- [Security policy](SECURITY.md): beta status, private disclosure and scope.
- [Threat model](docs/THREAT_MODEL.md): assets, attackers, and verified mitigations.
- [Self-audit](docs/SELF_AUDIT.md): read-only crypto review and its residual risks.
- [QA checklist](docs/QA_CHECKLIST.md): manual beta checklist and release sign-off.
- [Deployment](docs/DEPLOYMENT.md): only for hosting the web version, which is not planned.
- [Release process](docs/RELEASE.md): gates, tagging, release notes and hotfixes.
- [User guide](docs/USER_GUIDE.md): installing, everyday use, backups, recovery.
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
