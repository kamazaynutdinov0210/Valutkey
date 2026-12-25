# Privacy note

VaultKey is a password manager that runs entirely in your browser. This note
describes what it does with your information in plain language.

## The short version

- **No account.** There is no sign-up, no email address and no user profile.
- **No analytics, telemetry or tracking.** The app makes no third-party requests
  and loads no ads, fonts or scripts from other sites.
- **Your vault stays on your device.** Everything you save is encrypted with
  AES-256-GCM before it is written to the browser's storage.
- **The host only serves files.** The web server delivers the app; it does not
  receive your vault, your master password or your recovery key.

## What is stored, and where

| Data | Where | Encrypted? |
|---|---|---|
| Passwords, usernames, notes, tags, history, reminder metadata | This browser's IndexedDB | Yes, per record |
| Vault header (salt, Argon2id settings, wrapped keys) | This browser's IndexedDB | Keys are wrapped; the header itself is not secret |
| Device-unlock secret (passkey-derived) | This browser's IndexedDB | Yes, tied to this vault and device |
| Backup and sync files you choose | The file or cloud folder you pick | Yes, `.vaultkey` files are encrypted |
| A CSV file you export | Your downloads | **No.** VaultKey says so and asks for your master password first |
| Preferences (sidebar, motion, locking and clipboard times, password style, last-backup time) | This browser's local storage | No; contains no vault content |
| Activity log (events such as "backup created") | This browser's storage | Encrypted when the vault is unlocked; events recorded while locked are held as pending metadata until the next unlock |

The app never writes your master password, recovery key or decrypted entries to
disk. The unlocked key exists only in memory and is dropped when VaultKey locks.

## Network activity

VaultKey is built to work offline. In normal use it makes **same-origin requests
only** (loading the app and its files). The Content Security Policy restricts
network connections to the same origin, and the automated tests check that no
external request is made during normal local use.

If you choose a file in a cloud folder for sync, the browser writes that file
through the operating system. Your cloud provider stores the encrypted file, not
the plaintext. VaultKey does not contact the provider itself.

## Your choices

- **Backups:** you decide where backup and sync files go.
- **Notifications:** reminders are opt-in and can be turned off in Settings.
- **Device unlock:** opt-in; it stores a passkey-derived secret on this device
  only and never in backups.
- **Deleting data:** clearing this site's data in your browser removes the local
  vault. Keep an encrypted backup if you want to restore it later. There is no
  server-side copy to delete.

## Beta address

The current beta address may change. Storage and passkeys are tied to the exact
web address, so a move means restoring from a backup. During the beta, use fake
data only; if you keep real data, keep an up-to-date encrypted backup. See
[DOMAIN_MIGRATION.md](docs/DOMAIN_MIGRATION.md).

## Reporting a problem

For bugs and suggestions, use the project's GitHub Issues. For a security
problem, follow [SECURITY.md](SECURITY.md) and report it privately; do not open a
public issue.

## Changes

This note describes the app as of `1.0.0-beta.3`. The same text in short form is on the site at `/privacy/`. If data handling
changes, the change is recorded in [CHANGELOG.md](CHANGELOG.md).
