# Launch announcement

Replace `<address>` with the link to the release before you post. The facts below match version 1.0.0-beta.3.

## Short post

> VaultKey is a password manager for Windows that stays on your computer. No account, no server, no internet connection. It is free, open source and in beta: no outside expert has audited it yet, so try it with things you can afford to lose. <address>

Image: `banners/social-wide.png`. Alt text: “The words: Your passwords, kept on your own device. Beside them, VaultKey on a phone showing one login with its password hidden.”

## Longer post

**VaultKey: a password manager with no server**

Most password managers keep your encrypted vault on their servers. VaultKey doesn’t have any. It is a program for Windows that encrypts each item and stores it on your own computer. It never goes online, not even for updates.

What it does:

- Keeps logins, secure notes, cards, identities and Wi-Fi details, with extra fields of your own.
- Makes passwords and passphrases with a cryptographic random source.
- Lists weak, reused and missing passwords, worked out on your device.
- Shows one-time codes, if you choose to keep their secrets next to the password.
- Saves encrypted backups, and moves between devices through a file you control.
- Imports CSV files from browsers and other managers, and exports one if you leave.

How it protects you: your master password goes through Argon2id with 64 MB of memory, and every item is encrypted with AES-256-GCM. The threat model says what that covers and what it doesn’t.

What to know first:

- It is a beta and has not been independently audited.
- If you lose both your master password and your recovery key, nobody can open the vault.
- It doesn’t fill in passwords, scan QR codes or check for leaks.
- It is for Windows 10 and 11 only. It is not signed yet, so Windows warns about an unknown publisher.
- Windows Hello and cloud folders still need testing on real computers, and reports help.

Download it at <address>. The source code is at https://github.com/kamazaynutdinov0210/Valutkey.

## Questions you will get

**Why should I trust you?** You don’t have to take our word. The code is public, the threat model lists the weak points, and the program cannot look up any internet address. An independent audit has not happened yet.

**Why does Windows warn me?** A signing certificate costs money every year, and this beta doesn’t have one. Each release lists checksums, so you can see that your file is the same one. That does not replace a signature.

**How will it make money?** Answer this one yourself. Nothing in the app is paid today.
