# Milestones

| # | Scope | Verified by |
|---|---|---|
| M0 | Vite + React + TypeScript + Tailwind, strict CSP and headers file, PWA shell, CI | build, CSP test, install test |
| M1 | Crypto core: Argon2id worker, HKDF, AES-256-GCM, key wrapping, verifier, recovery key, constant-time compare | known-answer vectors (AES-GCM, HKDF, Argon2id), tamper and wrong-key tests |
| M2 | Generator, entropy math, strength meter, hash tool | bias, entropy and class-guarantee tests |
| M3 | Four-screen app: setup, recovery key, unlock, auto-lock, vault (add, edit, delete, search, tags, copy and clear) | unit + browser tests |
| M4 | Rotation reminders, suggestions, history, opt-in notification | date maths tested in four time zones, browser test with a moved clock |
| M5 | Install prompt, offline, update banner, persistent storage, opt-in closed-app reminders | offline browser test |
| M6 | Encrypted backup, restore, folder sync, per-entry merge, tamper and rollback checks | multi-device scenarios, tamper tests |
| M7 | Change password, new recovery key, new vault key, replace-from-file, unlock with this device | rotation tests, virtual-passkey browser test |
| M8 | Accessibility scans and fixes, headers, documentation, review notes | axe scans in light and dark, tap-target and focus tests |
| M9 | Device-unlock enrollment race/state guard; restore atomicity; whole-vault binding scrub | `tests/unit/device-unlock.test.ts`, entries tests |
| M10 | Password Health foundation (`analyzeVaultHealth`) + UI | `tests/unit/health.test.ts` |
| M11 (superseded) | Opt-in breach check was removed in rc.2; CSP `connect-src` is `'self'` only | `security-headers.test.ts`, `docs/SECURITY_AUDIT.md` |
| M12 | CSV import: preview/mapping/dedup/unsafe-URL removal | `tests/unit/importCsv.test.ts` |
| M13 | Security Activity 2.0: metadata-only log, encrypted-at-rest when unlocked | `tests/unit/activity.test.ts` |
| M14 | Vault org: sort/favorites/category/last-used filters + UI | `tests/unit/search.test.ts`, e2e |
| M15 | UI/UX 2.0 polish + a11y foundations (focus, motion, contrast) | Playwright axe (light/dark, desktop/phone) |
| M16 | Backup/sync reliability UX (permission/conflict/rollback/offline) | e2e backup suite |
| M17 | Performance (memoized derivations) + compatibility matrix | `docs/COMPATIBILITY.md` |
| M18 | Validation: full e2e/axe, regression fixes, dependency audit status, S1/S2 hardening, toolchain upgrade | e2e 68/68 (historical), `audit:prod` 0, dev audit 0 high/critical, unit 275/275 (historical) |
| M19 | Dashboard wiring (Home tab), entry duplicate action in UI, README WCAG 2.2 note, lint/typecheck green | typecheck, lint, unit 275/275 and e2e 68/68 (historical at M19) |
| M20 | Applications & Accounts module, automation registry/manual adapter, snooze, Entry model extensions, a11y transition fix (no UI automation toggle shipped; flags are metadata only) | typecheck, lint, unit 275/275 and e2e 68/68 (historical at M20) |
| M21 (rc.2) | UX-01 mobile nav/icons/order; PERF-01 atomic bulk import; PERF-02 cached batched health ratings wired into Overview; archived/deleted exclusions; DOC-01 refresh | Historical M21 run: 304 unit tests (36 files), 86 e2e tests; count superseded by later rows |
| M22 | Opt-in scheduled encrypted backups to the chosen sync file, 6/12/24/72-hour intervals, in-app only | `tests/unit/autoBackup.test.ts` |
| M23 | Local backup status panel: last backup, next automatic backup, and last scheduled result/error | `tests/unit/backupStatus.test.ts` |
| M24 | Trusted Types trial behind a capability check; strict same-origin script-URL policy for the service worker and Argon2 worker | `tests/unit/trustedTypes.test.ts`, `tests/unit/security-headers.test.ts` |
| M25 | IndexedDB `onversionchange` handling and blocked-open rejection without connection pooling | `tests/unit/storage.test.ts` |
| M26 | Local PWA checks for same-origin precache contents and offline app-route navigation | `tests/e2e/offline.spec.ts` |
| M27 | Sync merges use the guarded vault-id writer, so a stale tab cannot write into a replaced vault | `tests/unit/sync-service.test.ts` |
| M28 | Non-secret vault id and record count preview before destructive backup replacement | `tests/unit/sync-service.test.ts`, `tests/e2e/security.spec.ts` |
| M29 | Large CSV previews are paged and count hidden selected rows | `tests/e2e/entries.spec.ts`, `docs/IMPORT_EXPORT.md` |
| M30 | Vault-load errors clear on retry; reminder day is stored only after a notification is shown; one timestamp per vault-header operation | `tests/unit/vault-load.test.ts`, `tests/unit/suggest-notify.test.ts`, `tests/unit/rotate.test.ts` |
| M31 | Applications automation filters/stat, native modal dialog focus handling, shared toast/skeleton, explicit long-password strength cap, build-time version footer | `tests/e2e/applications.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/unit/strength-typed.test.ts`, `tests/e2e/offline.spec.ts` |
| M32 | Entry list renders in batches of 200; further code-splitting reviewed and not adopted (heavy paths already lazy-loaded and precached) | `tests/e2e/entries.spec.ts`, `docs/COMPATIBILITY.md` |
| M33 | Final local-only hardening: axe coverage for all major screens and key dialogs, auth-screen heading focus, shared entry-delete dialog, named Applications controls, AA danger colors, cancellable toast timers, direct vault-load state coverage, stronger delete/count E2E assertions, dead-code cleanup, and basic social metadata | `tests/e2e/a11y.spec.ts`, `tests/e2e/applications.spec.ts`, `tests/e2e/entries.spec.ts`, `tests/unit/vault-load.test.ts`, `tests/e2e/crypto-csp.spec.ts`, `tests/unit/metadata.test.ts`, `CHANGELOG.md` |

Current verification: **335 unit tests in 41 files** and **98 browser tests** (desktop + phone-360), typecheck/lint/lint:actions/build/audit:prod PASS.

Not built, by decision: a server, accounts, an Electron/Tauri wrapper (the PWA installs on desktop; revisit only if a native feature is needed).
