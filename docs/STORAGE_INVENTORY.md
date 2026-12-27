# Storage inventory and erase behaviour

This document records every place VaultKey can store something on a device, what the
**Erase all data on this device** action removes, and what it cannot remove. It was written
from the source code and checked against a local Chromium build (`vite build:e2e`, served at
`http://localhost:4173`) with DevTools/`page.evaluate` probes.

Status: applies to `1.0.0-beta.1` and later on the `release/beta-erase` line.
It does not describe an independent security audit.

## 1. Where data lives

In the Windows program, everything below is inside `%APPDATA%\VaultKey`, which Chromium manages. *Erase all data* empties
the stores and leaves the folder with Chromium's own files (caches of the program's files, window state). Deleting the
folder removes those too. The parts about the service worker, caches and browser settings only apply to the web version.

### IndexedDB — database `vaultkey`, version 2

The app opens one database and two object stores. Connections are opened per operation and
closed promptly, so the database can be deleted.

| Store | Key | Contents | Secret? |
|---|---|---|---|
| `meta` | `header` | Vault header JSON: vault id, KDF parameters, salt, wrapped vault key, format version | No (encrypted wrapping) |
| `meta` | `securityActivity` | Up to 200 security events, encrypted with the vault key | Encrypted |
| `meta` | `securityActivityPending` | Security events recorded while locked, in plain text (event type, time, optional detail such as a chosen file name or an item count; no passwords, keys or entry contents) | Non-secret metadata |
| `meta` | `generatorDefault` | Password style for new items (length and character types, never a password), encrypted with the vault key | Encrypted |
| `meta` | `deviceUnlock` | Credential id plus the vault key wrapped by the platform passkey's PRF secret; used for "unlock with this device" | Encrypted |
| `meta` | `syncState` | Sync bookkeeping: this device's random id, last revision, and when a shared file was last written or read. Never entry contents | Non-secret metadata |
| `meta` | `syncHandle` | A File System Access `FileSystemFileHandle` for the chosen backup/sync file | Non-secret handle |
| `meta` | `reminderHint` | The next reminder date (`nextDueAt`) only | Non-secret metadata |
| `meta` | `lastBackgroundDay` | Local day of the last background notification | Non-secret metadata |
| `meta` | `recovery-key-used` | Flag that the vault was reset with a recovery key | Non-secret metadata |
| `records` | `id` | Encrypted vault entries (`EncryptedRecord`): ciphertext, nonce, id | Encrypted |

Probe result on a fresh unlocked vault: `indexedDB.databases()` returned
`[{ name: "vaultkey", version: 2 }]`; `meta` contained `header` and `securityActivity`;
`records` contained the encrypted entries.

### `localStorage` (non-secret preferences and markers)

| Key | Purpose |
|---|---|
| `vk.autoLockMinutes` | Auto-lock interval |
| `vk.sessionLimitHours` | Longest time to stay unlocked |
| `vk.clipboardSeconds` | When a copied value is cleared |
| `vk.terms` | Which version of the terms someone agreed to. No age, name or time |
| `vk.motion` | Reduced movement |
| `vk.sidebar` | Sidebar with names or icons only: `wide` or `narrow` |
| `vk.notify` | Reminder notification opt-in |
| `vk.lastNotifiedDay` | Local day of the last notification |
| `vk.background` | Background reminder opt-in |
| `vk.lastBackupAt` | When a backup was last saved on this device (ms) |
| `vk.autoBackup` | Automatic-backup opt-in |
| `vk.autoBackupHours` | Automatic-backup interval |
| `vk.autoBackupRun` | Short result of the last automatic backup |
| `vk.persistence` | Result of the browser's persistent-storage request (`granted`/`denied`/`unsupported`) and when it was asked |
| `vk.eraseInProgress` | Non-secret erase marker (see §3) |
| `vk.eraseCompletedAt` | Non-secret time of a completed erase, used by the first-run banner |

`vk.theme` was used up to 1.0.0-beta.2. VaultKey now has one look, and removes that key when it starts.

`localStorage` never contains the master password, recovery key, vault key, entries or
plaintext secrets. Losing it loses preferences only.

### `sessionStorage`

The app writes nothing to `sessionStorage`. A probe after normal use found it empty.

### Cache Storage

The service worker (`vite-plugin-pwa`, `injectManifest`) precaches static build files under
`workbox-precache-v2-<origin>/`. It contains only app code, CSS, icons, the Argon2 WASM and
the typed-password dictionary — never vault data. Probe: one cache,
`workbox-precache-v2-http://localhost:4173/`.

### Service workers and background sync

- Registration: `/sw.js`, scope `/`.
- Periodic background sync tag: `vaultkey-due-check` (only when the person enables
  background reminders in a browser that supports it).
- The service worker reads the non-secret `reminderHint` and shows a notification; it does
  not keep a copy of the vault.

### Installed app (Home Screen / standalone)

- An installed PWA is still the same origin, but on iOS a Home Screen app may keep its own
  storage separate from Safari tabs, depending on the version. Erasing in one container does
  not necessarily clear the other; the app tells people to check both.
- Erasing data does **not** uninstall the app or remove its icon from the Home Screen or app
  list. That is an operating-system action.
- The erase deliberately unregisters the service worker, so the first launch after an erase
  needs the network. An installed app launched offline may show the browser's error page
  instead of VaultKey; the next successful load registers the worker again.

### Cookies

None. The app sets no cookies; a probe found none.

### OPFS and File System Access

- Origin Private File System: the app does not use it. Probe: OPFS root empty.
- File System Access: only a `FileSystemFileHandle` is stored in IndexedDB (`syncHandle`).
  The file it points to lives outside the origin — usually a chosen `.vaultkey` file in a
  local folder or a cloud-synced folder. **The app can forget the handle; it cannot delete
  the file.**

### Passkey references

"Unlock with this device" creates a platform passkey and stores `deviceUnlock` in IndexedDB.
The credential itself lives in the operating system/authenticator (Windows Hello, Android,
iCloud Keychain, a password manager, a security key). VaultKey only stores the credential
id and an encrypted copy of the vault key.

### Clipboard

Copied secrets are written to the system clipboard and overwritten after 30 seconds while the
app is open. The clipboard is not storage, and the app cannot read it back to verify.

### Backups and exports

A manual backup is downloaded through the browser's normal download flow. A folder/sync
backup uses File System Access. Both are ordinary files outside the origin: cloud drives,
`Downloads`, USB disks, mail attachments and so on.

### Browser history and URL

The app is a single page with no router and no secret in the URL or hash. A probe found
`history.length === 2` (the initial entry plus the app). Erase replaces the current history
entry with `/` and does not add a new one.

## 2. What **Erase all data on this device** removes

Entry points:

- Unlocked: **Settings → Erase all data on this device**.
- Locked: **Erase this device**.

Both open an in-page dialog (no `alert`/`confirm`/`prompt`) that explains consequences,
offers **Save a backup first** where possible, shows a stale-backup warning when applicable,
and requires typing `ERASE`. The destructive button stays disabled until the word matches
exactly; focus starts on **Cancel**. The lock-screen path additionally requires an explicit
"no backup I still need" checkbox. The unlocked path asks for the master password again when
the tab was unlocked more than two minutes ago.

The erase sequence is:

1. Write the non-secret `vk.eraseInProgress` marker **before** changing anything.
2. Lock the vault (clear the in-memory vault key) and wipe the clipboard countdown.
3. Clear all `localStorage`, then immediately rewrite the marker.
4. Clear `sessionStorage`.
5. Delete the whole `vaultkey` IndexedDB database. Browsers without
   `indexedDB.databases()` get the strongest equivalent: clear both object stores in one
   transaction.
6. Re-read storage (`session.init()`), then delete the database again because opening it can
   recreate an empty one.
7. Delete every Cache Storage entry.
8. Unregister every service worker and the `vaultkey-due-check` periodic sync tag.
9. Read everything back and verify: database absent (or header/records/meta empty), no
   `localStorage` keys except the marker, no `sessionStorage`, no caches, no registrations.
10. Only after verification: rewrite the URL to `/`, record `vk.eraseCompletedAt`, remove the
    marker and show the first-run screen with an honest banner.

The service worker is deliberately unregistered. On the next load the app fetches from the
network, re-registers the worker and remains installable. The first reload after an erase
therefore needs a network connection; this is documented in the dialog and Help.

## 3. Resume and multiple tabs

- The marker contains only `{ startedAt, version, reason }`. It never contains vault data,
  a password or a key.
- On load, a marker makes the app finish the erase before showing any vault state.
- If a step fails, the marker stays and the screen reports exactly what failed, with
  **Try again** and manual instructions (clear this site's data in browser settings). No
  success is ever reported when verification fails.
- Two tabs coordinate through the existing `BroadcastChannel` session channel and the Web
  Locks API where available. The erasing tab publishes `locked` and then `erased`; any other
  open tab locks immediately and shows "This device's vault was erased in another tab",
  without showing vault data.
- A tab that is already locked also receives `erased` and shows the same screen.

## 4. What the app **cannot** erase

Erasing affects only this origin's data in this browser profile on this device. It cannot
remove:

- Downloaded/copied backup files, the sync file chosen through File System Access, or copies
  in cloud drives, mail, chat, sync clients and version history.
- Passkeys kept by the operating system, iCloud Keychain, Google Password Manager, a password
  manager or a hardware security key. The app-stored reference is deleted; the credential is
  not. Delete it in the OS/authenticator (iOS: Settings → Passwords; Android: Google Password
  Manager/Chrome; Windows: Settings → Accounts → Passkeys; macOS: System Settings →
  Passwords). Exact labels vary by version.
- Anything copied into another app, note, screenshot or password manager.
- Browser history entries, download history and other sites' data.
- Data in another browser, browser profile, private window or device.
- The installed app itself, its icon and any separate storage an iOS Home Screen app may keep
  from Safari tabs. Erase the other container separately, and remove the icon/app in the OS.
- Copies in process memory or browser crash dumps. `session.lock()` drops the app's reference
  to the vault key, but JavaScript cannot guarantee that every copy in memory is overwritten.
- An existing SW-controlled page in another tab that never receives the message (for example
  a suspended tab). On its next load it sees the empty storage; it must not keep showing a
  vault. The marker/erase makes the shared database empty.

## 5. Storage persistence and eviction

- After the first successful setup, restore or manual backup (never on page load), the app
  calls `navigator.storage.persist()` if available. It records `granted`, `denied` or
  `unsupported` in `vk.persistence` and continues either way. It does not require the
  permission and does not retry in a loop.
- Settings shows the honest state: persistent storage makes eviction *less likely*, not
  impossible. When persistence is not granted and no recent backup is recorded, the
  backup warning is stronger. If `navigator.storage.estimate()` is available, the app shows
  usage/quota and warns when the quota is nearly full.
- iPhone/iPad guidance: add VaultKey to the Home Screen, open it regularly, and keep an
  encrypted backup. Safari may clear data for web apps that are not used; the app says
  "may", not a fixed rule. A Home Screen app can keep storage separate from Safari tabs.
- Android guidance: installing from the browser menu can make storage more durable, and an
  installed app is easier to open regularly. Android may still clear app storage when space
  runs low or the app is unused for a long time.
- Settings shows the same phone guidance based on the current device and display mode; it
  does not claim a fixed eviction period on either platform.

**Silent disappearance cannot be detected.** If the browser evicts the vault database while
the app is closed, the next load is indistinguishable from a first run: there is no header to
read and no way to tell "evicted" from "never existed". The only recovery is restoring an
encrypted backup. VaultKey therefore never claims that data loss can be detected or reversed.

## 6. Verification limits

The app verifies what the browser exposes: IndexedDB database listing/store contents,
`localStorage`, `sessionStorage`, Cache Storage keys and service-worker registrations.
It cannot verify OS-level passkeys, files outside the origin, browser HTTP caches, memory,
other devices or cloud copies. Those limits are stated in the dialog, banner, Help and user
guide instead of being hidden.
