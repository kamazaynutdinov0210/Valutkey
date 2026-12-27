# Moving VaultKey to a new address

> Only for the web version. The Windows program has no address; to move it to another computer, save a backup and
> restore it there.

> Status: the beta runs on a temporary `<PAGES_PROJECT_NAME>.pages.dev` address.
> While `isTemporaryAddress` is `true` in `src/config.ts`, every user-facing
> notice says the address may change and testers should use fake data only (or
> keep an up-to-date encrypted backup if they choose to store anything real). This guide is the safe path to a final domain.

## Why a move needs care

Browser storage (IndexedDB), service-worker caches and passkeys are scoped to the
**exact origin** — scheme, host and port. A build served from a new address is the
same app, but it cannot read the old address's data. Nothing is broken; the data
simply belongs to the old origin.

VaultKey never hard-codes an origin. The WebAuthn RP ID is the page's hostname,
the manifest `start_url`/`scope` are `/`, asset paths are relative, and the CSP
allows `'self'` only. So the same build works at both addresses without a code
change. The only switch is the wording: `isTemporaryAddress` in `src/config.ts`.

## What moves and what does not

| Thing | Moves by itself? | How to move it |
|---|---|---|
| Encrypted entries, notes, history, reminders | No | Save an encrypted backup on the old address, restore it on the new one |
| Master password and recovery key | Yes | They are not tied to the origin; the same password/recovery key unlocks the restored backup |
| Device unlock (passkey) | **No** | Passkeys are bound to the origin; turn device unlock on again at the new address |
| Sync-folder attachment | **No** | Choose the sync file again at the new address (the file is encrypted) |
| Service worker / offline cache | No | The new address installs its own copy on first visit |

## Owner checklist (before announcing the move)

1. Deploy the same verified build to the new domain. Keep the old address online.
2. Serve both addresses over HTTPS and run the live header check on both:
   `npm run check:headers -- --url https://<new-address>`.
3. Confirm the new address shows a **"This is a temporary beta address"** notice
   only while `isTemporaryAddress` is `true`. When the final domain is live and
   the old address shows the migration notice, set `isTemporaryAddress = false`
   and redeploy; the notice then disappears from the final address.
4. Keep the old address online for **at least 60 days** with a banner that points
   to the new address. Do not redirect the old origin to the new one before
   people have had time to migrate: a redirect does not move their stored data,
   and it can hide the fact that they need to restore a backup.
5. Do not reuse the old address for anything else, and do not let it expire while
   people may still need their old data.
6. Record the change in `CHANGELOG.md` and update the address notes in
   `README.md`, `docs/DEPLOYMENT.md` and `SECURITY.md` if needed.

The old-address banner is an owner/deploy step. The repository does not include a
second app for it; a short static page that links to the new address is enough.

## Person checklist (each device)

Do this on every device, **before** clearing anything at the old address:

1. At the **old** address, open **Settings → Backup and sync → Save a backup
   file**. Keep the `.vaultkey` file somewhere safe.
2. Open the **new** address from a trusted source (the project README on GitHub,
   not a link in a message or email).
3. Choose **Restore from a backup** and restore the file. Enter the master
   password (or recovery key) used when the backup was made.
4. Unlock and check that your items are there. If they are, the move worked.
5. Turn **device unlock** (passkey) on again at the new address, if you use it.
6. Reconnect sync by choosing the encrypted sync file again, if you use it.
7. Only then clear the old address's site data, and delete the backup file once
   you are sure you no longer need it.

If something is missing, do **not** clear the old address. Keep the backup file
and try again; the old data is still there until you delete it.

## Phishing and the canonical address

An attacker can copy the app to a look-alike address. The copy cannot read your
vault, but it can ask for your master password. Protect yourself:

- Always reach VaultKey from the address documented in the project README, or
  from a bookmark you saved from that source.
- VaultKey never asks for your master password by email, chat or a link in a
  message.
- The app shows the address you are on in **Help → The address you are using**.
  Check it before typing your master password.
- A passkey created at one address will not appear at another address. That is
  expected, and it is also a warning sign if an address claims to be VaultKey but
  cannot use your existing passkey.

## What the tests cover

The browser tests run the app at two different origins and check that:

- a backup exported at origin A restores at origin B (items and master password);
- the recovery key still unlocks the restored vault;
- the passkey/device-unlock record does **not** carry over;
- no vault data is readable before the vault is unlocked;
- no request leaves the page's own origin.

Real DNS, real Cloudflare project creation and real devices cannot be exercised
in this repository; they remain owner/manual steps.
