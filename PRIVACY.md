# Privacy note

VaultKey is a password manager for Windows that keeps everything on your computer.
This is the long version, for people who also read the source code. The app shows a
shorter one under *Privacy notice* on the first screen, in Settings and in Help. Its
text is in [`src/legal.ts`](src/legal.ts).

## The short version

- **No account.** There is no sign-up, no email address and no user profile.
- **No analytics, telemetry, crash reports or tracking.** The program makes no internet
  connections of its own, not even to look for updates.
- **Your vault stays on your computer.** Everything you save is encrypted with
  AES-256-GCM before it is written to disk.
- **Nobody receives anything.** KAMAZAY never gets your vault, your master password or
  your recovery key, and cannot restore them.

## What is stored, and where

Everything is in one folder of your Windows account: `%APPDATA%\VaultKey`.

| Data | Encrypted? |
|---|---|
| Items, their history, tags and reminders | Yes, each item by itself |
| Vault header (salt, Argon2id settings, wrapped keys) | The keys are wrapped; the header itself is not secret |
| Device-unlock secret (from a passkey) | Yes, tied to this vault and device |
| Activity list (events such as "backup created") | Yes. Events recorded while the vault is locked wait without encryption until the next unlock |
| Settings, the time of the last backup, the next reminder date, the name of a sync file, the version of the terms you agreed to | No. They contain nothing from your items |

Files you make yourself are where you put them. Backup and sync files (`.vaultkey`) are
encrypted. **A CSV file you export is not**; VaultKey says so and asks for your master
password first.

VaultKey never writes your master password, your recovery key or readable items to disk
by itself. The unlocked key exists only in memory and is dropped when VaultKey locks.
Windows may write memory to disk when it runs low or hibernates; turn on BitLocker or
device encryption to protect that.

## Age and terms

Before a vault is made, VaultKey asks you to confirm that you are 18 or older, or that a
parent or guardian agrees to the terms for you. It does not ask for a date of birth or a
name. It keeps only the version of the terms, on this computer.

## Connections

The program answers all its own requests from files packed inside it. Looking up internet
names is switched off, and the page's security policy allows no other address. Tests
check both.

Three things are outside VaultKey:

- **Links.** A website saved in an item, or a link to GitHub, opens in your own browser.
  That site then sees your visit.
- **Windows.** It may check a downloaded program with Microsoft before the first start. If
  you turned on clipboard history or clipboard sync, Windows may keep what you copy.
- **GitHub.** It sees that you download VaultKey, and keeps what you write in an issue.

If you put a sync file in a cloud folder, your cloud provider stores the encrypted file.
VaultKey does not contact the provider.

## Your choices and rights

- **See, correct or move your data:** open an item, change it, or export it.
- **Delete it:** *Settings → Erase all data*. Do this before you uninstall. Uninstalling
  alone keeps the folder, so that an update or a new installation finds your vault.
- **Reminders, device unlock, sync and one-time codes** are off until you turn them on.

We hold no personal data about you, so there is nothing for us to look up, correct or
delete. The [storage inventory](docs/STORAGE_INVENTORY.md) lists every stored value.

## The web version

The same code can be built as a web page, for development and tests. It is not offered to
the public. If someone hosts it, their web server sees the IP address, browser and time of
each visit, and the data is kept in the browser instead of the folder above.

## Reporting a problem

For bugs and suggestions, use the project's GitHub Issues. They are public. For a
security problem, follow [SECURITY.md](SECURITY.md) and report it privately.

## Changes

This note describes `1.0.0-beta.3`. If data handling changes, this note, the text in the
app and [CHANGELOG.md](CHANGELOG.md) change with it.
