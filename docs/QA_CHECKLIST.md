# VaultKey Manual QA Checklist

Paste into a GitHub issue. Tick items as you go and record the build (commit SHA / version) and date at the top.

**Build:** `____________`  **Tester:** `____________`  **Date:** `____________`
**Test against the staging deployment over HTTPS, not localhost**, so headers, CSP, service worker and passkeys behave as in production.

## 0. Test matrix

| Device / browser | Version | Tested | Notes |
|---|---|---|---|
| Windows Chrome | | [ ] | |
| Windows Edge | | [ ] | |
| macOS Safari | | [ ] | |
| macOS Chrome / Firefox | | [ ] | |
| iPhone Safari (browser tab) | | [ ] | |
| iPhone installed PWA (Add to Home Screen) | | [ ] | |
| Android Chrome (browser tab) | | [ ] | |
| Android installed PWA | | [ ] | |

Repeat sections 1–8 on each row, or at least on one desktop and one mobile device per engine (Chromium, WebKit, Gecko).

## 1. First run and vault creation
- [ ] The first screen ("Welcome to VaultKey") shows the beta / not-independently-audited notice.
- [ ] Create a vault with a strong password; strength meter behaves sensibly.
- [ ] Weak password is flagged (try `password123`).
- [ ] Recovery key shown once, copyable, and the app forces an acknowledgement ("I saved my recovery key").
- [ ] Reload: vault persists, locked state shown.
- [ ] Wrong password: clear error, no crash, no hint about which part failed; the delay grows after repeated failures.
- [ ] Correct password unlocks.

## 2. Recovery key
- [ ] "I forgot my password" → "Recovery key" + new master password → "Set new password and unlock" succeeds.
- [ ] After a recovery use, the warning "A recovery key was used to unlock this vault…" is visible in the Security section.
- [ ] Creating a new recovery key (Settings → "Make a new recovery key") clears the warning.
- [ ] Using the new recovery key shows the warning again.
- [ ] Wrong recovery key is rejected cleanly.

## 3. Passkeys / biometrics
- [ ] Register a passkey (platform authenticator: Face ID / Touch ID / Windows Hello / Android biometrics).
- [ ] Unlock with the passkey.
- [ ] Register a hardware key (e.g. YubiKey) if supported.
- [ ] Cancel the biometric prompt: app stays locked, no stuck state.
- [ ] Remove the passkey in the OS, then unlock with password fallback.
- [ ] Passkey still works after a browser restart.
- [ ] Passkey does **not** work from a different origin (expected).

## 4. Data integrity
- [ ] Create, edit, delete items; verify after reload (search, reveal, copy, edit, delete).
- [ ] Password history: editing pushes the old password (max 20) and restore works.
- [ ] Save an encrypted backup, wipe browser data, restore: everything restored.
- [ ] Import a corrupted file (flip some bytes): clean error, existing vault untouched.
- [ ] Import a file from a newer format version: clean error ("made by a newer version").
- [ ] Kill the tab mid-save (force close during a large write): vault opens intact.
- [ ] Open in two tabs, edit in both: no silent data loss, conflict handled.
- [ ] Very large vault (e.g. thousands of items): unlock time acceptable on the slowest device.

## 5. Cloud-folder providers
For each provider: Dropbox [ ], OneDrive [ ], iCloud Drive [ ], Google Drive [ ]
- [ ] Save the vault file to the synced folder.
- [ ] Open on a second device after sync.
- [ ] Edit on both devices while offline, then sync: conflict handled, no silent overwrite.
- [ ] Provider "online-only/on-demand" files: app handles a not-yet-downloaded file.
- [ ] File renamed or moved: app behavior is clear.
- [ ] An older authentic file is reported as an older copy rather than silently overwriting.

## 6. PWA and offline
- [ ] Install as PWA on desktop and mobile.
- [ ] Launch offline: unlock and use the vault (E2E covers this locally).
- [ ] Deploy a new version: update prompt appears and the update applies without data loss (requires a staging build).
- [ ] Old tab after update: no broken state.
- [ ] Clear site data: app warns before destroying the vault (if applicable).
- [ ] Offline page/fallback is sensible.

## 7. Reminders and notes
- [ ] Rotation reminder fires with the app open; Due soon / Overdue lists are correct.
- [ ] App in a background tab; app closed / device locked (record what actually happens per platform).
- [ ] Notification permission denied: graceful message.
- [ ] Time zone change and DST boundary.
- [ ] Notes-only behavior: automation flags never change a provider password; the assisted-change modal keeps the old password until you confirm. **Automation filters and the flagged-account counter were removed** (APP-003); confirm they are gone from the Apps screen and no dead UI remains.

## 8. Locking and session security
- [ ] Auto-lock after the configured timeout (default 5 min; choices 1/2/5/10/15; no "never").
- [ ] Lock when the tab is hidden or the device sleeps (as designed).
- [ ] After lock, no decrypted data visible in the DOM (inspect elements).
- [ ] No secrets in `localStorage`, `sessionStorage` or IndexedDB in plaintext (devtools → Application).
- [ ] No sensitive values in the console or network panel.
- [ ] No outgoing requests other than same-origin (devtools → Network).
- [ ] Clipboard: copied secrets clear after 30 s.
- [ ] Erase in another tab on the same origin: this tab locks immediately and shows the erased message.
- [ ] Screenshots / app switcher on mobile: note whether contents are exposed.

## 9. Accessibility and UX
- [ ] Keyboard-only: full flow, visible focus, no traps.
- [ ] Screen reader (VoiceOver / TalkBack / NVDA): unlock and item flows announced.
- [ ] 200% zoom and 360 px width: no clipped controls.
- [ ] Dark mode and high contrast.
- [ ] Error messages are understandable to a non-technical user.
- [ ] Automated axe sweep (WCAG 2.2 A/AA, light/dark, desktop/phone) is green: `npx playwright test tests/e2e/a11y.spec.ts`.

## 10. Erase this device
Run this on a **real iPhone** and a **real Android phone**, plus one desktop. Use fake data and a throwaway vault.
- [ ] Settings → **Erase all data on this device** opens an in-page dialog (no browser `alert`/`confirm`/`prompt`).
- [ ] Focus starts on **Cancel**; the destructive button is disabled until `ERASE` is typed exactly.
- [ ] The dialog says what is removed and what is not (backups, cloud copies, passkeys, copied data, browser history).
- [ ] **Save a backup first** downloads an encrypted file; the stale-backup warning appears when no recent backup is recorded.
- [ ] Cancel or a wrong word (e.g. `erase`) leaves the vault and its entries intact; reload still shows them.
- [ ] After the recent-unlock window (or a long-idle tab), the unlocked path asks for the master password again before erasing.
- [ ] Locked: **Forgot everything? Erase this device and start over** requires the no-backup checkbox **and** `ERASE`.
- [ ] Confirm erase: the screen reports progress, then shows the first-run setup with the honest "what was/was not erased" banner.
- [ ] In devtools → Application: `indexedDB.databases()` no longer lists `vaultkey`; `localStorage` has no vault/preferences (only the completion marker); `sessionStorage` is empty; Cache Storage is empty; no service-worker registration remains.
- [ ] Reload after the erase (needs network the first time): the app loads normally, re-registers the worker and can be installed again.
- [ ] From an installed app / Home Screen icon: erase, confirm the icon/app is still there, open it once **with** internet and confirm it loads and re-registers the worker, then remove the icon/app and confirm it is gone.
- [ ] iPhone/iPad: if VaultKey was used both in a Safari tab and from the Home Screen, erase in both places and confirm neither shows the old vault.
- [ ] On a short phone screen (around 360×568), the erase dialog keeps **Cancel** and the destructive button reachable, with no sideways scrolling, while the on-screen keyboard is open.
- [ ] Restore the pre-erase backup: the entries and passwords come back.
- [ ] Erase while a **second tab/device** is open on the same origin: the other tab locks and shows "This device's vault was erased in another tab".
- [ ] Interrupt an erase (close the tab or force a failure): on the next load the app finishes the erase before showing anything, or states clearly that it did not finish and offers **Try again**.
- [ ] Offline erase attempt: record the result honestly; no false success.
- [ ] Cloud-folder backup: erase, then restore the file from the cloud folder; confirm the old file is **not** deleted by the app.
- [ ] Device passkey (Face ID / Touch ID / Windows Hello / Android biometrics) is still listed in the OS/authenticator after erasing; delete it there manually and confirm VaultKey no longer offers it.
- [ ] No leftover URL, history entry or cached page references a vault after the erase.

## 11. Production deployment checks
- [ ] HTTPS only; HTTP redirects; HSTS present.
- [ ] securityheaders.com or Mozilla Observatory: record the grade `____`.
- [ ] CSP in production equals the tested CSP (`dist/_headers`); no console CSP violations.
- [ ] Trusted Types enforced with no violations.
- [ ] Lighthouse: Performance `__` Accessibility `__` Best Practices `__` PWA/installable `__`.
- [ ] Correct `Cache-Control` for the service worker file and `index.html`.
- [ ] If deployed on a temporary `pages.dev` address: the address-change notice is visible in setup, Settings and Help, and testers were told to use fake data only.
- [ ] If a final domain is being adopted: the move followed [DOMAIN_MIGRATION.md](DOMAIN_MIGRATION.md), including a fresh backup and re-enabling device unlock at the new address.
- [ ] `SECURITY.md`, `THREAT_MODEL.md` and the beta/unaudited notice present in the repo and visible in the app.

## Findings

| # | Severity | Device/browser | Steps | Expected | Actual | Issue link |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
