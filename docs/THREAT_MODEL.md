# VaultKey Threat Model

> Status: **verified against the implementation** on the `release/beta-erase` branch (VaultKey `1.0.0-beta.1`, public beta). The crypto, vault format and key hierarchy are unchanged from the reviewed `release/beta-polish` revision. Every row below was checked against the code and the automated tests. Anything that could not be confirmed is marked PARTIAL or NOT IMPLEMENTED rather than assumed. This is a self-review, **not** an independent audit.

## 1. What is being protected

| Asset | Why it matters | Evidence |
|---|---|---|
| Vault contents (entries, notes, history, reminders metadata) | Primary confidentiality target | Sealed per record: `src/crypto/records.ts` (`sealRecord`, AAD `vaultId\|record\|id\|v`). |
| Master password / passkey secret | Unlocks everything | Argon2id + HKDF split: `src/crypto/kdf.ts:76-100`. |
| Recovery key | Bypasses the password, so equal in value | 256 random bits + 3-byte checksum, Crockford Base32: `src/crypto/recovery.ts`. |
| Derived/wrapped keys (memory and at rest) | Direct path to plaintext | Non-extractable AES keys: `src/crypto/aead.ts:21-25`; wraps in `VaultHeader.wrapped`. |
| Vault file integrity | Corruption or rollback destroys user data | Sealed manifest + digests: `src/sync/file.ts:34-74`; merge guards in `src/sync/service.ts`. |
| Application code integrity | A malicious JS update defeats all crypto | CSP + Trusted Types: `security-headers.ts:5-42`; SHA-pinned CI actions (`lint:actions`). |

## 2. Trust boundaries and assumptions

- VaultKey is a Windows program (Electron, `desktop/`). All cryptography runs in its page, on the user's computer, and there is no backend. Rows T5, T11, T12, T13 and T16 are about the web version, which is only used for development and tests.
- The user's device, Windows account and VaultKey program are trusted while the vault is **unlocked**.
- The user's cloud-folder provider is **untrusted storage**: it can read, copy, delete, roll back or tamper with the encrypted vault file. The app detects tampering/rollback where possible (`src/sync/file.ts`, `src/sync/service.ts`).
- The static host and CDN are trusted to serve unmodified code (see T5). This is inherent to web apps.
- The user chooses a password with enough entropy; the strength meter helps but cannot enforce.

## 3. Attackers considered

1. **Storage attacker**: obtains the encrypted vault file (cloud account breach, stolen backup, stolen laptop while locked).
2. **Network attacker**: passive or active on the path to the host.
3. **Web attacker**: malicious page or injected content trying to run script in the app's origin (XSS) or exfiltrate data.
4. **Supply-chain attacker**: compromised npm dependency or build pipeline.
5. **Malicious host/CDN operator** or account takeover of the deployment platform.
6. **Local attacker with brief physical access** to an unlocked or recently used session.

Explicitly **not** defended against: a device fully compromised by malware, malicious browser extensions with page access, a hardware keylogger, a coerced user.

## 4. Threats and mitigations

| ID | Threat | Mitigation (as implemented) | Verification | Residual risk |
|---|---|---|---|---|
| T1 | Offline brute force of the vault file | Argon2id, default 64 MiB / 3 passes / 1 lane, per-vault 16-byte salt; parameter bounds 19 MiB–256 MiB, 2–10 passes; parameters stored in the header | **VERIFIED**: `src/crypto/kdf.ts:9-27`; worker re-validates `src/crypto/argon2.worker.ts:9-21`; E2E `tests/e2e/crypto-csp.spec.ts` | Weak passwords remain crackable |
| T2 | Ciphertext tampering, swapping or splicing of records | AES-256-GCM with AAD `vaultId\|record\|recordId\|version`; manifest AAD `vaultId\|manifest\|1`; fresh 96-bit random IV per seal | **VERIFIED**: `src/crypto/aead.ts:16-37`, `src/crypto/records.ts:9-26`; malformed-input tests in `tests/unit/crypto-*` | — (detected) |
| T3 | Rollback to an older vault version via cloud storage | Sealed manifest contains a monotonic `revision`; each device stores the highest revision it has seen and returns `older` (nothing written) unless the user explicitly accepts it | **PARTIAL**: `src/sync/service.ts:13-17, 98-100, 173-180`. A fresh device with no local baseline cannot detect an older-but-authentic file; the user sees the "older copy" confirmation. | Cloud can serve an older authentic file to a device that has never seen a newer one; accepted and surfaced |
| T4 | XSS or script injection | Strict CSP (no inline/eval; `script-src 'self' 'wasm-unsafe-eval'`), Trusted Types (`trusted-types default`, `require-trusted-types-for script`), `connect-src 'self'`, `base-uri/form-action/object-src/frame-ancestors 'none'` | **VERIFIED**: `security-headers.ts`; E2E `tests/e2e/smoke.spec.ts` ("serves strict security headers"), `tests/e2e/crypto-csp.spec.ts`; **PARTIAL** for browsers without Trusted Types (CSP still applies) | A single CSP bypass exposes the unlocked session |
| T5 | Malicious code served by compromised host or CDN | HTTPS-only + HSTS, SHA-pinned CI actions, lockfile, minimal dependencies; no third-party scripts | **PARTIAL**: controls verified (`lint:actions`, `npm ci`, CSP), but a compromised host can still ship malicious JS with no user-visible sign. Deploy steps require owner account 2FA/HTTPS (see `docs/DEPLOYMENT.md`). | Inherent to web apps; mitigated by process, not code |
| T6 | Dependency supply-chain compromise | `npm audit` gates, SHA-pinned actions, lockfile, scoped overrides, no `audit fix --force` | **VERIFIED**: `npm audit`/`audit:prod` = 0 at this revision; `lint:actions` green | Zero-day in a transitive dependency |
| T7 | Data loss from interrupted or concurrent writes | Atomic whole-vault replacement, guarded header/record writes, stale-session detection, IndexedDB `onversionchange` handling | **VERIFIED**: `src/vault/session.ts:58-124`, `src/vault/storage.ts` (`StaleSessionError`), unit tests; E2E `backup.spec.ts`, `vault-flow.spec.ts` | Provider-specific sync conflicts |
| T8 | Key or plaintext lingering in memory, storage or logs | Non-extractable keys; lock drops the key; clipboard clears after 10 to 90 s (30 by default); `console` forbidden by lint; activity log stores metadata only | **VERIFIED**: `src/crypto/aead.ts:21-25`, `src/vault/session.ts:151-153`, `eslint` no-console rule, `src/security/activity.ts`; `tests/e2e/memory.spec.ts` searches the memory of a locked page for typed passwords | JS cannot reliably zero memory |
| T9 | Recovery key reuse or misuse | Use is recorded (`recovery-key-used` meta); Security screen shows a warning until a new recovery key is created and confirmed; creating a new key clears it | **VERIFIED**: `src/ui/screens/SecuritySection.tsx`, `src/ui/screens/Unlock.tsx`; unit + E2E `tests/e2e/recovery-key-reuse.spec.ts` (5 consecutive passes) | User stores the recovery key insecurely |
| T10 | Passkey/biometric downgrade or bypass | Passkey is origin-bound via WebAuthn PRF; password fallback remains | **PARTIAL**: implemented (`src/unlock/`), but real-device/hardware verification is out of scope for this beta | Fallback path is only as strong as the password |
| T11 | Origin change strands data or credentials | Storage and passkeys are origin-bound; the beta discloses that the address may change and documents backup → restore at the new address | **PARTIAL (beta)**: the temporary-address notice is shown in setup, Settings and Help; `docs/DOMAIN_MIGRATION.md` gives the safe path, and `tests/e2e/domain-migration.spec.ts` proves items/password restore while device unlock/passkeys do not carry over. A user who ignores the notice and clears the old address without a backup can still lose local data. No final domain is chosen yet. | Domain change without a backup starts users from nothing |
| T12 | Service worker serves stale or malicious cached code | Update banner; restart installs the new worker and locks the vault; cache contents are same-origin static files | **VERIFIED (static)**: `src/pwa/updates.ts`, `src/sw.ts`; E2E `tests/e2e/pwa-update.spec.ts` (reload keeps vault usable), `offline.spec.ts` (precache/routes). Live new-version→banner→restart E2E needs a staging build. | Users on old versions |
| T13 | Phishing clone of the app | Help always shows the exact address you are on and explains that a copy at another address cannot read your vault but can try to steal your master password | **PARTIAL (beta)**: the origin shown in Help is derived at runtime (no hard-coded final domain to compare against yet); guidance is in Help, `docs/DOMAIN_MIGRATION.md` and the user guide. | Users cannot fully distinguish a clone until a canonical domain exists |
| T14 | Local attacker on an unlocked device | Auto-lock after inactivity (default 5 min; choices 1/2/5/10/15), measured by the wall clock and checked before activity is counted, so a sleeping computer wakes locked; a longest session (default 12 h; 1/4/12 or none); lock on tab hide/return and on `pagehide`; no "never" option | **VERIFIED**: `src/ui/prefs.ts:5-29`, `src/ui/shell/Shell.tsx:161-178`, `src/vault/idleLock.ts`; E2E `vault-flow.spec.ts` ("locks by itself after the inactivity time") | Unlocked session is fully exposed |
| T15 | "Erase" gives a false sense of removal while copies survive | The erase dialog lists what is and is not removed; it offers a backup first and requires typing `ERASE`; the lock-screen path adds a no-backup checkbox; `docs/STORAGE_INVENTORY.md` and Help name backups, cloud folders, copied data, browser history, OS/authenticator passkeys, the installed app icon, a possible separate iOS Home Screen container and the online first launch as out of reach | **VERIFIED (UI + unit/E2E)**: `src/ui/erase/EraseDialog.tsx`, `src/pwa/platform.ts`; `tests/e2e/erase.spec.ts` (enumeration, old export still restores, two-tab, installed-app wording, short-phone dialog); marker/verification/platform unit tests | A user who ignores the text can still expect too much |
| T16 | Browser evicts the vault while the app is closed, and the loss is undetected | The app calls `navigator.storage.persist()` after setup/restore/first backup, records the answer, shows it honestly in Settings, and strengthens the stale-backup warning when persistence was not granted; phone and installed-app guidance is device-aware but never claims a fixed eviction period; docs state that silent disappearance cannot be detected | **PARTIAL**: `src/pwa/persistence.ts`, `src/pwa/platform.ts`, `src/pwa/persist.ts`, `tests/unit/persistence.test.ts`, `tests/unit/platform.test.ts`; real eviction cannot be forced reliably in CI and is not simulated end-to-end | Data can still be evicted; only a backup restores it |
| T18 | Two tabs set up a vault at the same time and one overwrites the other | `replaceAll` names the vault it expects to replace and storage refuses anything else inside one transaction | **VERIFIED**: `src/vault/storage.ts`; `tests/e2e/two-tabs.spec.ts` | — |
| T19 | Someone at an unlocked device exports everything as readable text | The CSV export needs the master password again, with the same growing delays as unlocking, and is written to the activity list | **VERIFIED**: `src/vault/session.ts` (`confirmPassword`), `src/ui/screens/ExportSection.tsx`; `tests/e2e/items.spec.ts` | The person can still read items one by one while it is unlocked. The exported file is unprotected |
| T20 | An older app version removes data it does not know | Unknown keys and item types survive every edit from this version on | **PARTIAL**: `src/vault/entry.ts`, `tests/unit/entries.test.ts`; 1.0.0-beta.2 and earlier do not have this and drop item types and extra fields when they save such an item | Update every synced device first |
| T21 | One-time code secrets stored next to the passwords give someone who opens the vault both steps of a sign-in | Optional and off until a secret is added; the form says so and advises a separate authenticator app for the most important accounts. The secret is an ordinary hidden field inside the encrypted item: never searched, shown only in Edit | **PARTIAL**, accepted by design: `src/vault/totp.ts`, `src/ui/vault/EntryForm.tsx`; `tests/unit/totp.test.ts`, `tests/e2e/totp.spec.ts` | Two-step sign-in then protects against a leaked or guessed password, but not against an opened vault |
| T17 | Erase interrupted, or two tabs race each other | A non-secret `vk.eraseInProgress` marker is written before any destructive step; load resumes the erase before showing vault state; deletes are verified by reading storage back; success is shown only after verification; Web Locks (where available) and the existing `BroadcastChannel` serialise tabs and tell other tabs to lock | **VERIFIED**: `src/erase/engine.ts`, `src/erase/marker.ts`, `src/erase/verify.ts`, `src/vault/storage.ts` (`eraseVaultStorage`); unit tests `erase-engine`/`erase-marker`/`erase-verify`; E2E fault-injection, reload-resume and two-tab cases | A tab that never receives the message is corrected on its next load by the empty shared storage |
| T22 | The Windows program gives a page more power than a browser would | Context isolation, sandbox and no Node.js in the page; the bridge has two functions and carries no vault data; permissions are a short list; every address except its own is refused; new windows and navigation are refused, and only `http(s)` links are handed to the person's browser | **VERIFIED**: `desktop/main.mjs`, `desktop/preload.cjs`; `tests/desktop/app.spec.ts` | A flaw in Chromium or Electron. Code that already runs in the page could still open an outside link that carries data. There is no automatic update, so the owner must release new versions for security fixes |
| T23 | Someone replaces or changes the program | Checksums on the release; the packed files are checked at start (`enableEmbeddedAsarIntegrityValidation`), and running other code through Node.js or debugging switches is off | **PARTIAL**: settings in `desktop/package.json`; the debugging switch is tested in `scripts/check-windows-app.ps1` | The beta is **not signed**. Someone who can write to the program's folder can replace the whole program |
| T24 | Another program of the same Windows account reads the vault folder | Everything secret in it is encrypted, see T1 | **VERIFIED**: `tests/desktop/app.spec.ts` looks for readable text on the disk | It can still copy the encrypted vault and guess the password, read the clipboard, or record keys and the screen while the vault is open |

## 5. Security properties claimed

- A storage attacker with only the encrypted file learns little beyond approximate size and record count, provided the password is strong.
- Tampering with vault data is detected and rejected.
- The hosting provider cannot read vault data unless it ships malicious code (T5).

## 6. Properties NOT claimed

- No independent audit.
- No protection against compromised endpoints.
- No guaranteed rollback detection on a device that has never seen a newer revision (T3).
- No guaranteed background reminder delivery.
- No recovery if both password and recovery key are lost.
- No guaranteed removal outside this browser profile: backups, cloud copies, other devices, OS/authenticator passkeys, copied text and browser history survive an erase.
- Erasing does not uninstall an installed app, and on iOS a Home Screen app may keep storage separate from Safari tabs. Remove the icon/app and clear the other container separately.
- No detection of a silent storage eviction, and no guarantee that persistent storage will be granted.
- No guarantee that erased bytes are unrecoverable at the filesystem/SSD level; browser storage deletion is logical, not a secure hardware wipe.

## 7. Open questions — answered from the code

1. **KDF algorithm and parameters; stored in the file so they can be raised later?**
   Argon2id via hash-wasm in a Web Worker. Default `{ memKiB: 65536, iterations: 3, parallelism: 1 }` (`src/crypto/kdf.ts:9`), salt 16 random bytes (`src/crypto/wrap.ts:34`). Parameters live in `VaultHeader.kdf` (`src/crypto/types.ts:7-10`), so a later version can raise them per vault. Bounds are enforced (19 MiB–256 MiB, 2–10 passes).

2. **Format version field and tested migration path?**
   Yes: `VaultHeader.formatVersion: 1` (`src/crypto/types.ts:21`), `EncryptedRecord.v: 1`, and the file has `format`/`version` (`src/sync/file.ts:26-32`). A file with `version > 1` is rejected as `newer-format` (`src/sync/file.ts:88-90`). No migration path is implemented yet (only version 1 exists); the field exists to add one later.

3. **Does metadata leak outside the encrypted payload?**
   Partially, and by design. The file header is plaintext (vault id, KDF params, salt, verifier, wrapped keys) and the array of records reveals the **record count**; file size reveals approximate volume. Item titles, usernames, URLs, notes, timestamps and the manifest are encrypted (manifest sealed in `src/sync/file.ts:72`). The verifier is an HKDF of the Argon2 output, so it enables password guessing checks but not decryption (`src/crypto/kdf.ts:76-100`).

4. **Are exports encrypted by default? Warn loudly on plaintext export.**
   Yes. The normal export is the encrypted `.vaultkey` file (`exportFile` in `src/sync/service.ts`). A separate **Export as CSV** writes readable text for moving to another manager; it is marked as unprotected and asks for the master password (T19).

5. **How does the app behave on a newer vault version than it understands?**
   `parseVaultFile` throws `SyncError('newer-format')` (`src/sync/file.ts:89`), surfaced as "That file was made by a newer version of VaultKey. Update VaultKey and try again." (`src/ui/messages.ts:39-40`). The existing vault is left untouched.

6. **What is the auto-lock default, and can the user disable it?**
   Default **5 minutes** (`src/ui/prefs.ts:7`). The allowed choices are 1, 2, 5, 10 and 15 minutes (`:5`); there is no "never" option, so the user cannot disable auto-lock.

## 8. Review checklist for the crypto layer (`session.ts`, `wrap.ts`)

- [x] Nonces/IVs are never reused with the same key: fresh 12-byte random IV per encryption (`src/crypto/aead.ts:28`); no IV is persisted or reused. (Message-count bound for random 96-bit IVs is far above a vault's expected encryption volume; not separately enforced.)
- [x] AAD includes vault ID, record ID and format version (`src/crypto/records.ts:17`; manifest at `src/sync/file.ts:53`).
- [x] Constant-time comparisons where relevant: recovery checksum (`src/crypto/recovery.ts:72`, `src/crypto/ct.ts`).
- [x] Keys are non-extractable `CryptoKey` objects (`src/crypto/aead.ts:21-25`; `false` for extractable).
- [x] Failure paths never reveal which step failed: decrypt maps every error to `decrypt-failed` (`src/crypto/aead.ts:49-52`); wrong password maps to one code (`src/crypto/wrap.ts`).
- [x] Randomness comes only from `crypto.getRandomValues` (`src/crypto/aead.ts:8-10`).
- [x] Test vectors / malformed-input tests exist for decrypt and recovery-key parsing (`tests/unit/crypto-*`).
- [x] Property/fuzz-style checks for decrypt on malformed input are covered by unit tests; exhaustive fuzzing is not present (report-only item for the self-audit).

## 9. How to review

- Crypto implementation: `src/crypto/`; tests in `tests/unit/` (crypto, recovery, wrap, rotate).
- Headers: `security-headers.ts` → `dist/_headers` → E2E `tests/e2e/smoke.spec.ts`.
- Recovery UX: `src/ui/screens/SecuritySection.tsx`, `src/ui/screens/Unlock.tsx`, E2E `tests/e2e/recovery-key-reuse.spec.ts`.
- Deployment and post-deploy header checks: `docs/DEPLOYMENT.md`.
- A read-only crypto review with residual risks: `docs/SELF_AUDIT.md`.
