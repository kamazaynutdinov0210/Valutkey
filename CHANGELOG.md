# Changelog

All notable changes to VaultKey are documented here.
Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0-beta.3] — 2026-12-25 — dark emerald, more kinds of items, one-time codes

**Update VaultKey on every device before you sync.** The vault format is unchanged and older vaults and backups open as before. But 1.0.0-beta.2 and earlier do not know item types and extra fields, and drop them when they save such an item.

### VaultKey is now a program for Windows
- **An installer and a program that needs no installation** replace the website. All files are inside. It makes no internet connections, not even to look for updates, and opens links in your own browser.
- It also locks when Windows locks or sleeps, and before it closes. The clipboard is emptied then too, even if another window is in front.
- Your vault is in `%APPDATA%\VaultKey` and stays there when you update or uninstall. A vault from the web version does not move by itself: save a backup there and restore it here.
- It is not signed, so Windows warns about an unknown publisher at the first start.
- **Age and terms come first.** Before a vault is made or restored, you confirm that you are 18 or older, or that a parent or guardian agrees for you, and that you agree to the terms. VaultKey asks for no date of birth and keeps only the version of the terms.
- The terms, the privacy notice and all open-source licences can be read in the program.

### Security
- **A computer that slept past the lock time could wake with the vault open.** The first key press restarted the countdown before it was checked. The time is now checked first.
- **Setting up a vault in two tabs could overwrite the first one.** Storage now refuses to replace a vault that this tab did not know about.
- New: the vault locks after 12 hours however much it is used. Choose 1, 4 or 12 hours, or no limit, in Settings.
- New: choose when a copied value is cleared, from 10 to 90 seconds. Wording no longer promises that clearing always works.
- **The last password you typed could stay in the page's memory after locking.** The library behind the strength meter kept it. It is now cleared after every check.
- The encrypted activity list could lose events that arrived together, and a failed read could empty it.
- A vault file without a valid salt is refused with a clear error.

### Added
- **Secure notes, cards, identities and Wi-Fi**, each with fitting fields, and your own extra fields that can be hidden.
- **One-time codes.** Paste the setup key or `otpauth://` link from a site into a login, and the open item shows the current code with the time it has left. Imported secrets work at once. It is optional: anyone who opens the vault then has both the password and the code.
- **Reminders can be added, changed and removed on the Reminders screen**, without opening the item. It also shows what is coming up and what you changed in the last 30 days.
- Apps lists what VaultKey can work with on this device and whether it is set up. It is connected to no online service.
- **Quick find** on every screen: Ctrl K, ⌘K or the magnifying glass. Passwords and hidden fields are never searched.
- **Export as CSV** for moving to another password manager. The file is not encrypted, so it asks for the master password and a clear yes.
- Settings for the password style of new items, less movement, and the two locking choices above.
- A launch kit in `marketing/`.

### Changed
- **A new design in one look, dark emerald.** The light look and the theme choice are gone; a theme saved by an older version is removed. Nothing else you saved changes.
- **The valley fills the whole window.** The sidebar and the scroll bars have no panel of their own any more, so the picture shows through them.
- **A narrow window has five tabs:** Vault, Overview, Reminders, Generator and Apps. Settings, Help, Quick find and Lock are in the top bar. Questions such as *Delete?* come up from the bottom, near your thumb.
- **Moving pictures.** Green light flows over a mountain valley behind every screen and in an open item, and a glowing shield floats on the first screens and in the Generator. All drawn for VaultKey and stored for offline use. *Reduce motion* in Settings stops them.
- **Items have coloured signs** for a bank, mail, photos, a shop, travel or film, read from the name on your device only. Others keep their first letter.
- Overview puts the password check, suggestions and score side by side, with *View all* under your favorites, recent items and activity.
- **On a computer** the sidebar can show icons only, and the Vault shows how your passwords are doing beside the list.
- The Vault has buttons for passwords, cards, secure notes, Wi-Fi and identities, each with its number.
- Settings are grouped, with a list of sections beside them on a wide screen.
- **Password health shows a percentage you can check yourself:** the share of your passwords with nothing to fix. The old number out of 100, which could not be explained, is gone. It lists what is wrong with a button to fix it and, apart from that, what you might improve.
- Overview shows what is wrong, what is due, your favorites and what you used last, all from your own items.
- *Add password* is now **Add item**.
- **The Vault starts with search and your items.** Sorting and filters moved behind one *Filters* button, so the first item shows without scrolling.
- **Copy a password straight from the list**, without opening the item or showing the password.
- An open item has each Copy button beside its value. *Change password*, *Duplicate* and *Delete* are together at the end.
- A ring around the shield turns while your password is being checked, and never makes you wait.
- Overview puts what needs work first and leaves the rest quieter. Password health shows its counts only once the check is done.
- A password that is only due soon is now called that, in amber. Red is kept for what is late.
- Help is in the navigation once the vault is open, so its button no longer covers anything.
- Dates on Apps are all written the same way, and several problems on one item in Password health read as one sentence.
- Copy buttons show a tick and *Copied* for a moment. Dialogs grow from the button that opened them, and the parts of a screen appear shortly after one another. *Reduce motion* switches all movement off.
- In the delete question on Apps, Cancel is selected first, so Enter cannot delete by accident.

### Fixed
- CSV import dropped one-time code secrets and custom fields. They are now kept, and every column it cannot use is named.
- **When two devices changed the same item before a sync, the older version's notes, user name, website and extra fields were lost.** The newest version still stays, and the older one is now saved next to it as *… (other version)*. Its one-time code secret is kept too.
- Overview could freeze for a moment while it checked a large vault. The check now runs in short steps.
- Secure notes were rated as very weak passwords.
- Search now also finds email addresses and applications.
- An edit removed any data the app did not recognise. It now stays.
- The Vault tab stayed on Password health after a visit from Overview.
- The number beside Reminders and the daily notification counted passwords that are only due soon as due. Both now say which are due and which are due soon.

### Earlier in this version: the redesign

#### Changed
- **One consistent look.** Every screen now uses the design system's own colours, with all greens and greys on one hue, warnings on amber and errors on red. Cards stand apart by colour and a tinted shadow instead of outlines, dividers and stripes, and the capital-letter labels are gone. The rules are in `docs/DESIGN_SYSTEM.md`, and new tests keep them.
- **Shorter button labels, always on one line.** *I already have a backup file* is now **Restore from a backup**; *Forgot everything? Erase this device and start over* is **Erase this device**, with the explanation beside it; *Unlock with fingerprint, face or device PIN* is **Unlock with this device**; *Make a new vault key (advanced)* is **Make a new vault key**; *Replace this vault with a backup file* is **Replace from backup**; *Choose a backup file to merge* is **Merge a backup file**; *Save new master password* is **Save new password**; *Check a password you already use* is **Check a password**.
- Reminder badges say “2 due” or “1 soon” instead of showing a red number, and overdue items are bold as well as red.
- Colours change at once instead of fading. Only movement and opacity are animated, because the browser can draw those smoothly while the next screen is being built.
- The favicon and app icons show the same green shield as the app. They were a blue keyhole.

#### Added
- A preview image, a clearer title and description, and a large card for links shared in chat apps. Set `SITE_URL` when building so other sites can load the image; see `docs/DEPLOYMENT.md`.
- A small bundled font (5 kB, JetBrains Mono, OFL) for passwords, keys and hashes, with a slashed zero so `0` and `O` cannot be mixed up. It works offline and nothing is downloaded from another site.

#### Fixed
- **Text fields had no visible focus ring**, so keyboard users could lose their place.
- **A long username could hide the title of a password on phones.** The username and tags now sit under the title.
- A very long title made Overview, Password health and Apps scroll sideways.
- Phone tab names and some Overview labels were cut off ("Remin…", "Saved…").
- The Help button could cover the last button on a page.

## [1.0.0-beta.2] — 2026-12-21 — erase, storage persistence and fixes

### Fixed
- **Erase with a second tab open could report failure.** While the erase ran, the other tab locked and its lock screen read from IndexedDB, which re-created an empty `vaultkey` database after it had been deleted. Verification then said "The vault database still exists", the erasing tab showed "The erase did not finish", and the other tab never showed the erased-elsewhere notice (about 1 run in 3 in the two-tab E2E test). Verification now deletes such an empty database once more and accepts an empty database as holding no data; a database that still holds a header, records or device settings still fails.
- **A copied secret could stay on the clipboard.** Browsers refuse clipboard writes while the page is not focused, which is the usual case after switching apps to paste. The 30-second wipe failed silently and the countdown ended anyway. A refused wipe is now retried as soon as VaultKey is focused or visible again.
- **`npm run preview` (and so `npm run test:e2e`) crashed on machines without IPv6** with `EAFNOSUPPORT :::4173`. The new `scripts/preview.mjs` uses the dual-stack `::` when available and falls back to `0.0.0.0`.
- **The clipboard countdown could start above 30 seconds** (for example "cleared in 34s") because it counted from a stale time until its next tick. It now starts at the real time left.
- **CSV import:** a row that failed validation could be ticked again, which made the whole import fail. Such rows are now disabled and say why. LastPass `grouping` (folder) is imported as a tag and `fav` as a favorite instead of being dropped.


### Added
- **Erase all data on this device** in Settings, and **Forgot everything? Erase this device and start over** on the lock screen. Both use an in-page dialog (no `alert`/`confirm`/`prompt`), explain what is and is not removed, offer **Save a backup first** where possible, warn about a stale backup, and require typing `ERASE`. The lock-screen path also requires a no-backup checkbox; the unlocked path asks for the master password again after a two-minute recent-unlock window.
- Resumable erase: a non-secret `vk.eraseInProgress` marker makes the next load finish the erase before showing vault state. The sequence locks first, clears the clipboard countdown and both web storages, deletes the whole `vaultkey` IndexedDB database (or clears its stores where database deletion is unavailable), clears Cache Storage, unregisters service workers and periodic sync, then reads everything back before reporting success. Failures keep the marker, show what failed, and offer **Try again** plus manual site-data instructions.
- Cross-tab erase notice: other open tabs lock immediately and show "This device's vault was erased in another tab" through the existing `BroadcastChannel`.
- Honest first-run banner after an erase, listing what was and was not removed.
- Persistent-storage request after setup, restore or the first backup (`navigator.storage.persist()`), recorded in `vk.persistence`; Settings shows the real state and, when `navigator.storage.estimate()` is available, usage/quota with a near-quota warning. The stale-backup warning is stronger when persistence was not granted.
- `docs/STORAGE_INVENTORY.md`: every IndexedDB store/key, `localStorage` key, Cache Storage entry, service worker, handle, passkey reference and clipboard surface, plus what an erase cannot remove. It states explicitly that a silent storage eviction cannot be detected.
- iPhone/iPad guidance (Home Screen, open regularly, keep a backup; Safari **may** clear data) in setup, Help and the user guide.
- Phone-aware erase and storage guidance: an installed app is told that erasing does not uninstall its Home Screen/app-list icon, that the first launch after erasing needs the network (an offline launch may show the browser's error page), and that a Home Screen app may keep storage separate from Safari tabs on iOS. Android and iPhone/iPad persistence wording is selected from the current display mode and device family.
- The erase dialog keeps **Cancel** and the destructive button in a sticky, safe-area-aware footer, so both stay reachable on a short phone screen and with the on-screen keyboard open.
- Help and user-guide sections for erasing a device, passkey removal by platform, storage persistence/eviction and silent disappearance.
- Unit tests for the erase marker, resume sequencing, verification, recent-unlock window and persistence/estimate wording; E2E coverage for the unlocked and lock-screen paths, wrong word/Cancel, post-erase storage enumeration, old-export re-import, fault injection with retry, reload-mid-erase, two-tab notification and re-authentication.
- `scripts/check-erase-hook-absent.mjs`, which fails if the Playwright-only erase fault hook appears in a normal production build.

### Changed
- `DataSection` in Settings now reports persistent-storage state honestly instead of promising that the browser will not clear data; it also shows storage usage when the browser exposes an estimate.
- Backup settings show the stronger stale-backup warning when the browser has not granted persistence and no recent backup is recorded.
- The erase flow reuses the existing storage layer; `session.ts`, crypto primitives, the vault file format and the key hierarchy are unchanged.
- The service worker is unregistered during an erase and registered again on the next normal load. The first reload after an erase needs a network connection; the app remains installable.

### Security
- No CSP, Trusted Types, crypto, vault-format or key-hierarchy change. The E2E fault hook is compiled only in `vite build --mode e2e` and is absent from the production bundle.
- Documentation now states that erase and verification cover only this origin/browser profile: backups, cloud copies, OS/authenticator passkeys, copied data, browser history, memory and other devices survive.

## [1.0.0-beta.1] — 2026-12-08

### Added (beta polish)
- In-app **Help and about VaultKey** on every screen (setup, lock and unlocked), with the address you are on, phishing guidance, the three things to understand, backup/recovery steps, migration steps, known limitations and privacy/reporting links.
- Recovery-key panel now offers **Download as a file** and requires re-typing the last four characters, instead of a checkbox that could be clicked without saving anything.
- **Undo** for a deleted entry (10 seconds), plus a safer delete dialog.
- Honest **Saving… / Saved / Not saved** status for every write.
- **Clipboard countdown** banner, so the 30-second clear is visible.
- **Backup reminder** on Overview when the last backup is over 30 days old, with a direct action.
- **Lock** in the navigation (desktop sidebar and phone bar).
- First-run onboarding explainer for people who have never used a password manager.
- `PRIVACY.md` (plain-language privacy note), `docs/DOMAIN_MIGRATION.md` and `docs/USABILITY_TEST_PLAN.md`.
- Two-origin browser test for the migration path: backup restores items and password, recovery key still works, passkey/device unlock does not carry over, no data readable before unlock.
- Read-compatibility test for vaults written by the earlier build that still carry automation fields.

### Changed (beta polish)
- Version is `1.0.0-beta.1`; current-version docs now show the beta version instead of the earlier pre-release label (historical changelog entries are kept).
- The temporary `<project>.pages.dev` address is disclosed in setup, Settings, Help, README and the user guide, with a single `isTemporaryAddress` switch in `src/config.ts`.
- `SECURITY.md` uses GitHub private vulnerability reporting only (no placeholder email) and documents memory-wipe, rollback and temporary-address limits.
- Import copy states that nothing is saved until “Import selected”.
- The user guide covers Help, the address check, undo, the countdown and moving address.

### Security (beta polish)
- No CSP, Trusted Types, crypto, vault-format or key-hierarchy change. The app still hard-codes no origin: WebAuthn RP ID, manifest scope/start URL and asset paths derive from the runtime address.

### Security
- Scoped npm override pins `workbox-build`'s transitive `glob` to the patched 14.0.6 line (and `minimatch` to 11.0.9), clearing the 4 moderate dev/build advisories without `npm audit fix --force` or direct dependency major upgrades.
- Trusted Types trial now allows the Vite dev worker URL (`/src/argon2.worker.ts`) only in development builds (with no query string); production keeps the hashed `/assets/argon2.worker-*.js` allowlist only (SEC-004).
- Recovery via a recovery key is now surfaced: use is recorded (`recovery-key-used`) and the Security screen shows a warning until a new recovery key is created and saved.
- Header changes now use an optimistic IndexedDB guard, preventing a stale tab from overwriting a newer password or recovery header.
- A whole-vault replacement now locks every open tab and reloads the new header instead of leaving old tabs unlocked.
- Cross-tab locks now clear any pending clipboard secret immediately, matching the local lock path.
- The offline navigation route is now allowlisted to `/` and `/index.html` instead of every path in scope.
- Repeated wrong master-password attempts now add an in-memory progressive delay (1 s doubling to 30 s). Successful unlock, recovery/device unlock, or vault replacement clears it; no attempt state is persisted.
- IndexedDB connections now close on `onversionchange`, and blocked opens reject instead of hanging, without introducing connection pooling.
- Vault headers containing the `|` AAD delimiter in the vault id are now rejected as `invalid-header` before decryption.
- Sync merges prefer the guarded vault-id writer, so a stale tab cannot write records into a vault another tab replaced.
- Vault replacement now previews only the backup's non-secret vault id and record count before the destructive step.
- Vault-load errors clear on the next successful load or reload; header creation and recovery rotation capture one timestamp per operation.
- Removed a stale duplicate CI workflow outside `.github/workflows`; the action-pin checker now covers any top-level `workflows/` copy too.
- The reminder day is recorded only after the browser reports that the notification was shown; a blocked notification no longer throws or silently suppresses later reminders.
- Added `.dockerignore` and expanded `.gitignore` to keep local vault/import/backup files, environment and credential files, keys/certificates, and Playwright auth state out of commits and Docker build contexts.
- Added documentation-hygiene guidance: docs and examples use placeholders only and must not contain real master passwords, recovery keys, backups, tokens, or private keys; the existing docs were checked and no real secrets were found.

### Changed
- README and in-app copy now label the release as a **beta** and state that it is not independently audited, including the recovery warning (losing both password and recovery key = permanent data loss).
- Typed-password strength ratings now state when they are a lower bound: scoring is capped at the first 100 characters (full scoring of a 1024-character password takes about 10 seconds locally), so long passwords are no longer silently understated.
- Danger buttons use AA-contrast solid colors in both themes, including hover; white-text buttons no longer rely on hover opacity.
- Toast timers cancel any pending dismissal and clear on unmount, so a newer message cannot be hidden by an older timeout.
- Declared `1.0.0-rc.2` a public **beta** (not independently audited) by owner decision; no “audited” claim.
- Auth screens now move focus to their heading when the screen title changes, matching in-app screens.
- The entry delete confirmation uses the shared native dialog, with initial focus on “Keep it” and focus restored to the trigger on Escape; Edit/Duplicate/Delete stay behind the modal.
- Entry delete and password-history restore confirmations now use the shared native dialog instead of `window.confirm` (UX-001).
- Sync merges validate the incoming header before writing records and compare changes via canonical JSON; future header timestamps are clamped with a clock-skew flag, and future record timestamps are treated as conflicts (SYNC-001, SYNC-002).

### Added
- Security policy, threat model and manual QA checklist for the public beta (`SECURITY.md`, `docs/THREAT_MODEL.md`, `docs/QA_CHECKLIST.md`).
- Deployment guide for Cloudflare Pages and a release checklist (`docs/DEPLOYMENT.md`, `docs/RELEASE.md`), plus a dependency upgrade plan with no upgrades applied (DEP-003).
- Live security-header verification (`npm run check:headers -- --url …`), a CI guard for the generated `dist/_headers`, and a manual "Live security headers" workflow.
- A read-only cryptographic self-audit (`docs/SELF_AUDIT.md`) with its residual risks and post-beta recommendations; no crypto code was changed.
- Meta description and `robots.txt`, clearing the two local Lighthouse SEO findings without changing app behaviour.
- Documented local Lighthouse 13.6.0 results; deployed-site Lighthouse remains out of scope.
- Added an E2E guard that fails on any external request during normal local use.
- Opt-in scheduled backups to the chosen sync file (6/12/24/72 hours), running only while the app is open and unlocked, with no prompts or network requests.
- Local backup status panel showing the last backup time, next automatic backup time, and last scheduled result/error without storing secrets.
- Trusted Types trial behind a capability check: where supported, CSP requires script URLs to pass one narrow policy that allows only VaultKey's service worker and Argon2 worker; unsupported browsers are unchanged.
- Local PWA checks that precache entries are same-origin static files and that offline navigation serves only the app document routes.
- Applications notes and the assisted-change flow; flags are metadata only and never change a password at a provider (automation filters/counter removed, see below).
- Both Applications modals use the shared native dialog with Escape close, initial focus and focus restoration; toasts and skeletons are shared components.
- Large CSV previews are paged, with hidden selected rows counted so the import total cannot be understated.
- Settings footer shows the build-time version from `package.json` instead of a hand-maintained string.
- Large vaults reveal entries in batches of 200, so very long lists no longer mount every row at once.
- Axe WCAG sweeps now cover Overview, Applications, Password Health, recovery confirmation, locked/unlock, and destructive/assisted dialogs in light/dark on desktop and phone.
- Direct unit coverage for vault-load state clearing, plus a fake-clock browser test for toast timer replacement.
- Basic Open Graph/Twitter metadata pointing to the existing same-origin app icon, with static tests for the tags; a dedicated 1200x630 card remains open.

### Removed
- Applications automation filters and the flagged-account counter from the UI (APP-003); automation flags remain notes-only metadata and the assisted-change flow keeps the old password until the person confirms. Vault fields are left readable (ignored by the UI), so the vault format is unchanged.
- Optional HIBP breach-check feature and its consent preference. The app has no external request capability; CSP `connect-src` is `'self'` only.
- Unused automation adapter/registry scaffolding and the unused crypto barrel; the CSP test fixture now imports concrete crypto modules.
- Unused category preset constants that implied a picker the UI does not provide. Free-form categories remain supported and the dashboard's legacy secure-note count is unchanged.
- Unreachable standalone `Restore` branch; restore is now only the embedded form inside `AuthLayout`.

## [1.0.0-rc.2] — 2026-11-28

### Added
- CRM-style entrance: shared `AuthLayout`, redesigned unlock/setup/restore flows.
- Password Health center (`analyzeVaultHealth`) with score, reused/weak/old/insecure-URL reporting, and actionable suggestions.
- Optional, consent-gated breach checking (k-anonymity range query; no plaintext/full hash leaves the browser).
- CSV import with preview, dedup, and unsafe-URL scheme removal.
- Local, metadata-only security activity timeline (encrypted sealed record when vault key is available).
- Vault organization: sort (title/updated/recent/added), favorites-only, category filter, category field, and `markAccessed` (recently used).
- Reliability UX for backup/sync: permission/conflict/rollback/offline guidance, busy states, older-copy confirmation.
- `docs/COMPATIBILITY.md`, `docs/IMPORT_EXPORT.md`.
- Repository scaffolding: `LICENSE` (MIT), `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue/PR templates, Dependabot, CodeQL, `.editorconfig`, `.gitattributes`.
- Mobile navigation icons with a consistent tab order and accessible reminder badge (UX-01).
- Atomic bulk import through one `createMany` transaction with per-row validation feedback (PERF-01).
- Cached, batched password-health ratings shared by Password Health and Overview (PERF-02).
- Navigation and bulk-import/health unit and browser test coverage.

### Changed
- UI/UX 2.0 polish across all screens; stronger focus-visible and reduced-motion handling; 44px touch targets; WCAG-oriented contrast fixes.
- Backup/sync status messaging and merge outcome reporting.
- Both breakpoints now use `Vault → Overview → Reminders → Generator → Apps → Settings`; Overview reuses the cached health report instead of recomputing ratings.
- Version metadata updated from `1.0.0-rc.1` to `1.0.0-rc.2`; documentation refreshed with fresh rc.2 verification counts.

### Fixed
- Device-unlock enrollment race/state guard (re-check expected vault id).
- Restore atomicity (prefer atomic `replaceVault`/`idbVaultReplacer`) and device-binding scrub on whole-vault replacement.
- E2E regressions from restyle (search/history/reminders copy, a11y `Back` selector ambiguity, dark-mode contrast).
- Archived and deleted entries are excluded from reminders, health reports, dashboard totals and search results.
- Reminder badge placement during navigation transitions and the saved-password history button's accessible name.
- Unbounded animation wait in accessibility scans replaced with a bounded settle wait, so infinite animations cannot hang E2E.
- Repaired vault instance setup after interrupted lint fix (`sessionRef` declaration order).

### Security
- CSP `connect-src` limited to `'self' https://api.pwnedpasswords.com` for opt-in k-anonymity breach checks only.
- Metadata-only activity; unsafe URL schemes stripped on import.
- **KDF anti-downgrade (S1):** sync auto-adoption refuses a header whose KDF cost is weaker than the current header (`weak-header`); equal/stronger still adopted.
- **Argon2 bounding (S2):** worker client enforces a 60s timeout (`kdf-timeout`) and the worker re-validates memory/iteration limits as defense in depth.

### Changed (toolchain)
- Upgraded dev toolchain to Vite 7.3 / Vitest 4.1 / `@vitejs/plugin-react` 5.2 / vite-plugin-pwa 1.3 / ESLint 9.39 / `typescript-eslint` 8.72 / TypeScript 5.9 / Playwright 1.65. Cleared all high/critical dev advisories (the fresh rc.2 full audit now reports 0 vulnerabilities after a scoped transitive override). Node 22.12+ required (Node 20 no longer supported).
- Accessibility scans now target WCAG 2.2 A/AA (light + dark, desktop + phone).
- CI/CD: all workflow actions pinned to 40-hex commit SHAs; `npm run lint:actions` enforces this.
- Full `npm audit` reports 0 vulnerabilities after a scoped override pins `workbox-build`'s transitive `glob` to 14.0.6; `npm audit fix --force` is intentionally avoided. `npm run audit:prod` remains clean.

## [1.0.0-rc.1] — prior baseline
- See `docs/MILESTONES.md` (M0–M8) and git history for the baseline feature set.