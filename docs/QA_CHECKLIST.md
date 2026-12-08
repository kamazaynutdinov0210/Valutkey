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
- [ ] Screenshots / app switcher on mobile: note whether contents are exposed.

## 9. Accessibility and UX
- [ ] Keyboard-only: full flow, visible focus, no traps.
- [ ] Screen reader (VoiceOver / TalkBack / NVDA): unlock and item flows announced.
- [ ] 200% zoom and 360 px width: no clipped controls.
- [ ] Dark mode and high contrast.
- [ ] Error messages are understandable to a non-technical user.
- [ ] Automated axe sweep (WCAG 2.2 A/AA, light/dark, desktop/phone) is green: `npx playwright test tests/e2e/a11y.spec.ts`.

## 10. Production deployment checks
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
