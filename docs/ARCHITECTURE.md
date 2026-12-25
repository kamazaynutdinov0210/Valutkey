# VaultKey architecture

Everything runs in the browser. There is no backend; a cloud folder only ever holds ciphertext.

## Layers
- **ui/** React shell and screens (Overview, Vault, Reminders, Generator, Apps & accounts, Settings, plus the Vault's Password Health view). Never touches raw keys.
- **vault/, reminders/, sync/, generator/, unlock/, tools/** plain TypeScript services (no React imports, easy to test).
- **crypto/** the only code that calls `crypto.subtle` or the Argon2 WASM. Argon2 runs in a Web Worker.
- **IndexedDB** stores ciphertext and the non-secret vault header.
- **sw.ts** precaches the built files for offline use.

## Folder structure
```
src/{crypto,generator,vault,reminders,sync,unlock,tools,ui}/   sw.ts  main.tsx
tests/{unit,e2e}/   docs/   public/   security-headers.ts   vite.config.ts
```

## Key hierarchy (implemented from M1)
```
master password + salt -> Argon2id -> masterSecret
   HKDF "auth" -> verifier (stored)        HKDF "kek" -> KEK (memory only)
random Vault Key (VK) --AES-GCM wrapped by--> KEK        (wrapped.password)
                      --AES-GCM wrapped by--> recovery key (wrapped.recovery)
                      --AES-GCM wrapped by--> WebAuthn PRF secret (this device only)
Entry JSON --AES-256-GCM(VK, random IV, AAD = vaultId|id|v)--> IndexedDB / sync file
```

## Data model
`VaultHeader` (kdf params, salt, verifier, wrapped VK copies), `EncryptedRecord { id, v, iv, ct }`,
and `Entry` (title, username, url, password, notes, tags, dates, generator settings, rotation, history, deletedAt).
Full type definitions land with M1/M3 in `src/vault/`.

## Single source of truth for headers
`security-headers.ts` feeds `vite preview`, the generated `dist/_headers`, and the unit tests, so the policy we test is the policy we ship.

## M1 crypto module map (`src/crypto/`)
- `argon2.ts` hash-wasm Argon2id; `argon2.worker.ts` + `argon2Client.ts` run it off the UI thread (fresh worker per call).
- `kdf.ts` password normalization (NFKC), parameter limits, HKDF, password -> verifier + KEK.
- `aead.ts` AES-256-GCM with random IV and AAD; `records.ts` seals/opens JSON records.
- `wrap.ts` create vault, unlock (password / recovery), change password, reset via recovery.
- `recovery.ts` 256-bit recovery key, Base32 with checksum.
- `ct.ts` constant-time compare and wipe. `errors.ts` fixed-message error codes.
- Argon2 is injected (`Argon2Fn`), so tests call hash-wasm directly and the app uses the worker.

## M2 generator and tools (`src/generator/`, `src/tools/`)
- `random.ts` `randomInt` uses `crypto.getRandomValues` with rejection sampling (no modulo bias).
- `password.ts` picks every character uniformly from the pool and retries until each chosen kind appears.
  `entropy.ts` counts that space exactly (inclusion-exclusion), so the reported bits are exact.
- `passphrase.ts` picks words from a pluggable list (default: BIP-39 English, 2,048 words = 11 bits each).
- `strength.ts` generated secrets use exact entropy. Typed passwords use zxcvbn-ts (pattern-aware, loaded on demand).
  Levels: <40 Very weak, <60 Weak, <75 Okay, <100 Strong, else Very strong bits.
- `index.ts` `generate`, `parseSettings` (validates settings read back from an encrypted entry).
- `tools/hashTool.ts` SHA-256/512 (Web Crypto), bcrypt (hash-wasm), Argon2id (reuses the M1 worker). Utility only; never stores input.

## M3a app shell (`src/vault/`, `src/ui/`)
- `vault/session.ts` the only holder of the unlocked Vault Key. States: loading, no-vault, locked, unlocked. `lock()` drops the key.
  A new vault lives in memory until the recovery key is confirmed, then the header is saved.
- `vault/storage.ts` IndexedDB `meta` store holds only the vault header (salts, wrapped keys, verifier).
- `vault/idleLock.ts` locks by the wall clock. It checks whether time is up before it counts new activity, so a computer that slept wakes to a locked vault. `Shell.tsx` adds a longest session time.
- `ui/clipboard.ts` copy, then overwrite after the chosen time (30 s by default); cleared on lock. Best effort: a browser may refuse.
- `ui/prefs.ts` non-secret preferences in localStorage. A saved number that was never offered is ignored.
- `ui/App.tsx` picks the screen from the session state. `ui/shell/Shell.tsx` is one `<nav>`: bottom bar on phones, sidebar from 768 px.
- There is one look, dark emerald: the `--vk-*` tokens in `src/index.css` are defined once. No theme is chosen, stored or read.

## M3b vault entries (`src/vault/`, `src/ui/vault/`)
- `totp.ts` one-time codes (RFC 6238 and 4226) with the browser's own HMAC. The secret is the extra field named in `itemFields.ts`, so the record format is unchanged. It returns null for anything it cannot read, never a guess.
- `entry.ts` the `Entry` type, input checks and limits, safe web links (http/https only), and `parseEntry`, which validates every
  decrypted record because decryption proves who wrote it, not that its shape is sane.
- `entries.ts` create / update / remove over encrypted records. Editing a password pushes the old one onto history (max 20).
  Deleting writes an empty tombstone, so no secret remains in storage and deletes can sync later.
- `search.ts` case-insensitive, every word must match, searches names, addresses, notes, tags, the item type and visible extra fields, never passwords or hidden fields.
- `itemFields.ts` which fields each item type offers. `type` and `fields` are optional keys inside the encrypted record, so the
  record format is still version 1. `parseEntry` keeps keys it does not know, so an edit never removes data from a newer version.
- `storage.ts` IndexedDB version 2 adds a `records` store (ciphertext only). Existing version 1 databases upgrade in place.
- `ui/useVault.ts` keeps decrypted entries in the Shell, so they are dropped on lock. A damaged record is counted and skipped.
- The hash tool lives in the Generator screen. The navigation is described in "Current navigation" below.

## M4 rotation reminders (`src/reminders/`)
- `schedule.ts` pure calendar arithmetic on year/month/day, so daylight saving and time zones cannot shift a due date. Months clamp to the
  end of shorter months (Jan 31 + 1 month = Feb 28/29) and always count from the original date. "Due today" is "soon"; overdue starts at midnight.
- `suggest.ts` a new password from the entry's own saved generator settings. Only a suggestion: `vault.rotate()` runs after the person confirms.
- `notify.ts` opt-in notification, at most one per day, with a generic message that never names an entry. Uses the service worker where required (Android).
- The Vault tab shows a banner and the Reminders tab shows a count whenever something is due; this does not depend on notification permission.
- Entry `rotation` = `{ every, unit, lastRotatedAt }`. A new password restarts the clock; renaming or changing only the interval does not.
- Closed-app notifications were added in M5 as an opt-in background reminder that stores only the next due date.

## M5 install, offline and updates (`src/pwa/`, `src/sw.ts`)
- `sw.ts` precaches every built file (including the Argon2 worker, its WebAssembly and the typed-password dictionaries), serves the app shell only for `/` and `/index.html` (`src/pwa/navigationRoutes.ts`, no client-side routes), claims open pages on activation (offline works without a second reload), and handles notification taps and the optional periodic check.
- Updates: the new worker waits. `pwa/updates.ts` raises a banner; "Restart to update" installs it and reloads, which locks the vault. Code never changes under an unlocked vault.
- `pwa/install.ts` captures Chrome/Edge's one-time install event early; iPhone/iPad get Share-menu steps; everything else gets generic steps.
- `pwa/persist.ts` asks the browser for durable storage after setup and from Settings.
- Closed-app reminders (opt-in, off by default): `pwa/background.ts` registers a periodic background sync and keeps one value, the next reminder date,
  in the device-local `meta` store. The worker compares it with today and shows a generic notification at most once a day. It cannot read titles, entries or keys.
  The value is never part of a backup or sync file.
- `pwa/hint.ts` is the shared, dependency-free decision logic (used by both page and worker, and unit tested).

## M6 backup and sync (`src/sync/`)
- **One file format** (`.vaultkey`, JSON) for backups and sync: the vault header, every encrypted record, and a sealed manifest. Nothing is encrypted a second time: the file opens with the master password or the recovery key.
- **Manifest** (encrypted with the Vault Key): revision number, writing device, record count, a fingerprint of every (record id, IV) pair, a fingerprint of the header, and when the master password last changed.
  A cloud service cannot forge it. It can still serve an *older authentic* file, which is why each device remembers the highest revision it has seen and warns when a file is older.
- **Integrity**: removing, adding or swapping a record, or editing the header, fails the manifest check and the file is refused untouched. A record that cannot be decrypted is counted and kept, so writing the file back never destroys it.
- **Merge** is per entry, newest edit wins, deletes are kept as tombstones. If both devices changed an entry since the last sync, the newest wins and the other password is kept in history. If the older version had a different title, user name, email, website, note or extra field, it is also saved as its own item, “… (other version)”. Its id is made from the older version, so every device makes the same one and merging again adds nothing. Whether both changed is judged from `sharedAt` in the sync state: the newest file taken in, or the first backup saved. The person is told how many conflicts and copies there were.
- **Sync** (`service.ts`): read the file, merge, write the result back. A file that is not VaultKey's, or belongs to another vault, is left alone. The revision is only recorded after a write succeeds.
- **Folder sync** uses the File System Access API (Chromium on computers). The chosen file's handle is stored on this device. Elsewhere, backup files can be put into a cloud folder by hand.
- **Scheduled backups** (`autoBackup.ts`) check every minute while the app is unlocked and, when the 6/12/24/72-hour interval has elapsed, run the same `syncWith` on that chosen file: **merge with what is on disk + write the combined encrypted result** (not just a snapshot copy). No new location, prompt, or network call is introduced; browsers do not guarantee execution after the app closes.
- **Backup status** (`status.ts`, `prefs.ts`) keeps only non-secret timestamps and a short plain-language result on this device. The Settings panel calculates the next due time from the last successful backup; an unreadable or older file is reported as a local status message, not as a vault change.
- **Restore** (`restore.ts`): the password or recovery key must open the file's own header and the file must pass its integrity check before anything is written. The header is saved last.
- A newer header is adopted from the file by per-group timestamps (`passwordChangedAt` for the password group, `recoveryChangedAt` for the recovery group; `headerMerge.ts`), not a single `headerChangedAt` on the manifest; a far-future timestamp does not auto-win (SYNC-001). Changing the password on one device carries to the others.

## M7 key management and device unlock (`src/crypto/rotate.ts`, `src/unlock/`)
- **Change master password**: re-wraps the same Vault Key under a new password key (new salt). Data is not re-encrypted. Other synced devices adopt the new header (by `changedAt`) after their next sync.
- **New recovery key**: re-wraps the same Vault Key under a new recovery key. The new header is saved only after the person confirms they stored the key.
- **New vault key**: `rotateVaultKey` makes a whole new vault (new vault id, key, salt, recovery key) and re-encrypts every record. It refuses if any record is unreadable (it would lose it).
  Header and records are replaced in one IndexedDB transaction (`idbVaultReplacer`). Sync file, sync history and device unlock are cleared, because they belong to the old vault.
  Other devices bring themselves up to date with "Replace from backup" (`replaceFromText`).
- **Device unlock** (`device.ts`, `webauthn.ts`): a platform passkey with the WebAuthn PRF extension produces a secret only that authenticator can reproduce (after fingerprint, face or PIN).
  An HKDF of it encrypts the Vault Key; the result is stored on this device only (`meta.deviceUnlock`), tied to the vault id, never in backups or sync files.
  Turning it on needs the master password (to obtain the Vault Key) and a second passkey prompt (to prove it works). If the device cannot do PRF, nothing is saved and the option is not offered.

## Current navigation

`src/ui/shell/Shell.tsx` owns the `<nav aria-label="Main">`. Below 768 px it is a fixed bottom bar with five destinations, from 768 px a sidebar. Both start with the same five, in the same order:

`Vault → Overview → Reminders → Generator → Apps`

- **Phone:** each has a decorative SVG icon (`aria-hidden`) above an 11 px label. Quick find, Help, Settings and Lock are in the top bar, in `<nav aria-label="More">`.
- **Sidebar:** Quick find above them; Settings, Lock and Help below. The last button switches between names and icons only (`vk.sidebar`). Until someone chooses, it is narrow below 1024 px. The names stay in the accessible name.
- Buttons are at least 44 px tall, carry `aria-current="page"` when active, and keep the global focus ring. "Apps" is the short label for "Applications & Accounts". The reminder badge never covers the icon, and its count is in the button's accessible name.

## Health and Dashboard data flow

- `src/vault/health.ts` separates findings (weak, reused, missing password) from advice (old, no username, expiring card, `http:` address). `securityScore` is the share of checked passwords with nothing to fix, rounded down, and null when there is nothing to check. The screens say so in words. It is not a rating of the vault’s security. Deleted and archived entries are excluded.
- `src/ui/useHealthReport.ts` caches strength ratings in memory under a non-secret key of `entry.id : (lastPasswordChangeAt ?? updatedAt)`. Unchanged entries are not re-rated; editing a password creates a new key. Ratings are produced in small batches, and both the Password Health and Overview screens consume the same hook. The hook returns a `pending` count used for the "Calculating…" status.
- `src/vault/dashboard.ts` accepts an already-computed health report and reuses it instead of recalculating strength data. `buildDashboard` also excludes deleted/archived records.
- No plaintext password is ever part of a cache key, a log message, or an error.

## Quick find

`src/ui/CommandPalette.tsx` opens with Ctrl K or ⌘K, but never over another dialog. It uses `searchEntries`, so it can't match a secret, and shows titles and usernames only. It is built on the native `<dialog>`: libraries such as cmdk and Radix add inline styles, which the security policy blocks.

## Public pages

`about/`, `privacy/` and `terms/` are separate static pages built by Vite with `src/site/`. They share the tokens and the generator, follow the same security headers, never open the vault's storage, and are left out of the offline cache. The app itself stays at `/`, because a vault belongs to its exact address and existing installs start there.

## Storage and bulk import

- `src/vault/entries.ts` `createMany` normalizes and validates every row, seals all records, then writes them with one guarded bulk transaction (`guardedPutMany`) or one `putMany` call for the in-memory test storage. Cache entries are updated only after the write succeeds, so a failed batch leaves no partial import.
- `src/ui/useVault.ts` exposes `createMany` and performs one React state update after the batch completes. `src/ui/screens/ImportSection.tsx` uses it instead of calling `create` in a loop; invalid rows are deselected and reported in the CSV preview and the final status note.
- IndexedDB is opened per operation; connections close on transaction completion and on `onversionchange`, so another context can upgrade or delete the database without waiting on a stale connection. Blocked opens reject instead of hanging. Version 2 adds the `records` store and upgrades version 1 databases in place. This is not connection pooling.

## Synchronization and tab coordination

- `src/sync/headerMerge.ts` splits master-password and recovery-key header changes into independent groups, uses per-group split timestamps with deterministic tie-breaks, and sets `changedAt` to the newer group timestamp. Sync adoption still rejects KDF downgrades and vault-id/format mismatches.
- `src/vault/tabSync.ts` wraps `BroadcastChannel` and publishes `vault-changed`, `header-changed`, `locked` and `update-applying` messages scoped to a vault id. `src/vault/instance.ts` ignores messages for another vault and locks this tab when another tab locks or applies an update.
- Guarded storage helpers compare the stored header's `vaultId` before writing and raise `StaleSessionError` when the session no longer matches. `src/ui/useSync.ts` builds the sync service only while unlocked and adopts headers through the session.
- Sync status and outcomes are surfaced in Settings; a successful merge updates the local backup timestamp and triggers a vault reload.
