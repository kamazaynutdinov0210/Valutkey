# Product audit for 1.0.0-beta.3

A review of the whole project against the product brief: what was found, what was fixed, how it was checked and what is still open. It was done by the same people who changed the code. **It is not an independent security audit.** Test counts and measurements are from this version, not copied from earlier documents.

## 1. What is here

| Part | What it does |
|---|---|
| `src/crypto/` | Key derivation, encryption, key wrapping, recovery key. The only code that handles raw keys |
| `src/vault/` | Items, search, health, storage, and the session that holds the unlocked key |
| `src/sync/` | Backup file, merge, CSV import and export |
| `src/generator/` | Random numbers, passwords, passphrases, strength |
| `src/reminders/`, `src/pwa/`, `src/unlock/`, `src/erase/` | Reminders, offline and updates, unlock with this device, erasing |
| `src/ui/` | Screens and components (React) |
| `about/`, `privacy/`, `terms/`, `src/site/` | Public pages |

React 18, TypeScript, Vite and Tailwind. No server, no account, no third-party request. [ARCHITECTURE.md](ARCHITECTURE.md) has the details.

## 2. What was found and fixed

Each defect was reproduced with a failing test or by reading the exact code path, then fixed, then covered by a test.

| Weight | Found | Now | Test |
|---|---|---|---|
| High | A computer that slept past the lock time woke with the vault open: the first key press restarted the countdown before it was checked | The time is checked first, by the wall clock, also if the clock is set back | `idleLock.test.ts`, `items.spec.ts` |
| High | Two tabs setting up a vault: the second silently destroyed the first | Storage refuses to replace a vault the tab did not know about | `two-tabs.spec.ts`, `session.test.ts` |
| High | An edit deleted any data in an item that this version did not know | Unknown keys and types survive | `entries.test.ts` |
| Medium | CSV import dropped one-time code secrets and custom fields | Kept as hidden fields; unused columns are named | `importCsv.test.ts` |
| Medium | The encrypted activity list lost events that arrived together, and a failed read could empty it | Events are written one after another; a failed read changes nothing | `activity.test.ts` |
| Medium | Password health showed a score out of 100 with no basis, and rated secure notes as very weak passwords | No score. Findings apart from suggestions, only for items with a password | `health.test.ts` |
| Medium | The app promised that the clipboard would be cleared. A browser can refuse | It says what it will try and what it can't promise | `clipboard.test.ts` |
| Medium | On a computer, opening an item from far down the list left its details out of sight | Details stay beside the list | `entries.spec.ts` |
| Low | While this version was being made, the password style for new items was saved unencrypted. GitHub's code scan pointed at it | It is encrypted with the vault key, as it is inside each item | `generatorDefault.test.ts`, `items.spec.ts` |
| Low | Enter in the delete question on Apps deleted at once, with no undo | Cancel is selected first | `a11y.spec.ts` |
| Low | The Vault tab stayed on Password health | It opens the list | `two-tabs.spec.ts` |

## 3. Cryptography

**Nothing changed in how the vault is encrypted.** One-time codes are a new, separate use of the browser’s HMAC. `src/crypto/`, `src/unlock/`, the vault file format and the security headers are identical to the previous version.

| Part | Used |
|---|---|
| Password to key | Argon2id, 64 MiB, 3 passes, 1 lane, 16-byte random salt, in a worker |
| Key split | HKDF-SHA-256: one value checks the password, the other unlocks the vault key |
| Items | AES-256-GCM, new 96-bit random IV each time, bound to vault, item and version |
| Vault key | 256 random bits, stored only wrapped, not extractable while in use |
| Recovery key | 256 random bits with a checksum |
| One-time codes | RFC 6238 with the browser's HMAC, checked against all 18 values published in the RFC |
| Randomness | `crypto.getRandomValues`, with rejection sampling in the generator |

New item types and extra fields are optional keys **inside** the encrypted item, so no migration was needed. `tests/fixtures/vault-beta2.json` is a made-up vault written by 1.0.0-beta.2. `compatibility.test.ts` proves that this version opens it with the password and with the recovery key, reads every value, saves changes and still rejects tampering. The earlier line-by-line review is [SELF_AUDIT.md](SELF_AUDIT.md).

## 4. Choices that differ from the brief

- **No component or motion libraries were added** (shadcn, Radix, Motion, Sonner, cmdk, React Hook Form, Zod, TanStack Table). Several insert inline styles, which the security policy blocks on purpose; loosening it for looks would be a bad trade in a password manager. The rest would replace working, tested code. Dialogs, quick find and motion use the browser's own `<dialog>` and CSS.
- **Storybook was not added.** The design rules are checked by tests and by scans of the real screens.
- **A few brand colours are used as fills only.** They are too pale for small text (WCAG AA). Text uses a darker shade of the same hue; [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) lists the measured values.
- **No screen recording or native packages.** The app installs from the browser. A storyboard is in `marketing/`.

## 5. Measurements

Production build, headless Chromium on a 4-core cloud machine, made-up data. A phone will be slower. Repeat with `node scripts/measure.mjs`.

| | 1,000 items | 5,000 items |
|---|---|---|
| Unlock and show the list (median of 3) | 0.9 s | 1.5 s |
| Encrypt and save all at once (import) | 0.5 s | 1.2 s |
| Search, key press to drawn result (median / slowest) | 21 / 39 ms | 50 / 61 ms |
| Memory in use | 37 MB | 93 MB |

These vary between runs: a repeat for 1,000 items on the same machine while it was busy took 1.7 s to unlock. Most of an unlock is Argon2id, which is slow on purpose and was not weakened.

- First paint: 0.14 s from a local server.
- Main script: 418 kB (132 kB compressed), against 409 kB (132 kB) before. The strength dictionaries load only when a password is first rated.
- Screen changes with the processor slowed 4×: the slowest single frame was 32 ms, which is 31 frames per second.

## 6. Checks

Run on this version, on Linux with Node 22 and Chromium:

| Check | Result |
|---|---|
| Lint, types, actions pinned to a commit | Pass |
| Unit tests | 521 passed, 53 files |
| Browser tests, computer and 360 px phone | 174 passed |
| Layout tests again with a wider font | 20 passed |
| Accessibility scan (axe, WCAG 2.2 A and AA) of every screen, dark and light | No problems found. A scan finds only part of what a person would |
| `npm audit`, all and production only | 0 known vulnerabilities |
| Security headers in the build | Pass |
| Two builds compared with `npm run checksums` | Identical |

Not run: Safari, Firefox, real phones, passkey hardware, cloud folder providers, a screen reader used by a person, and any penetration test.

## 7. Still open

| | What | Who |
|---|---|---|
| Must do before trusting it with real passwords | An independent security audit | Owner |
| Must do before a public launch | Try it on a real iPhone, a real Android phone, Safari and Firefox. Only Chromium is tested | Owner or testers |
| Now | Switch on GitHub private vulnerability reporting (repository settings, Security). It is **off**, but SECURITY.md and the site send people there | Owner |
| Before a public launch | Legal reading of `/privacy/` and `/terms/`; final web address and `SITE_URL` | Owner |
| Limit | Whoever serves the web app could serve changed code. Checksums and public source help; they do not remove this | Inherent |
| Limit | JavaScript can't reliably wipe memory. Malware or a harmful extension on an unlocked device sees what the person sees | Inherent |
| Limit | A device that never saw a newer sync file can't tell that an old one is old | Known |
| Limit | 1.0.0-beta.2 and earlier drop item types and extra fields when they save such an item | Update every device first |
| Limit | If one item was changed on two devices before a sync, the newest version wins. The other password is kept in the history, so is its one-time code secret; the other notes and extra fields are not | Known |
| Not built | Autofill, a browser extension, scanning QR codes, leak checks, attachments, sharing, a trash folder | Later |

**Readiness:** suitable for continued public beta with clear warnings. Not ready to be called stable or secure for real passwords until the audit and the device tests are done.
