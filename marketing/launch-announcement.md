# Launch announcement

Replace `<address>` before you post. The facts below match version 1.0.0-beta.3.

## Short post

> VaultKey is a password manager that stays on your device. No account, no server, works offline. It is free, open source and in beta: no outside expert has audited it yet, so try it with things you can afford to lose. <address>/about/

Image: `banners/social-wide.png`. Alt text: “The words: Your passwords, kept on your own device. Beside them, VaultKey on a phone showing one login with its password hidden.”

## Longer post

**VaultKey: a password manager with no server**

Most password managers keep your encrypted vault on their servers. VaultKey doesn’t have any. It runs in your browser, encrypts each item on your device and stores it there. You can add it to your phone or computer as an app, and it works without internet.

What it does:

- Keeps logins, secure notes, cards, identities and Wi-Fi details, with extra fields of your own.
- Makes passwords and passphrases with your browser’s cryptographic random source.
- Lists weak, reused and missing passwords, worked out on your device.
- Shows one-time codes, if you choose to keep their secrets next to the password.
- Saves encrypted backups, and moves between devices through a file you control.
- Imports CSV files from browsers and other managers, and exports one if you leave.

How it protects you: your master password goes through Argon2id with 64 MB of memory, and every item is encrypted with AES-256-GCM. The threat model says what that covers and what it doesn’t.

What to know first:

- It is a beta and has not been independently audited.
- If you lose both your master password and your recovery key, nobody can open the vault.
- It doesn’t fill in passwords, scan QR codes or check for leaks.
- It is tested automatically in Chromium. Safari, Firefox and real phones still need testing, and reports help.

Try it at <address>/about/. The source code is at https://github.com/kamazaynutdinov0210/Valutkey.

## Questions you will get

**Why should I trust you?** You don’t have to take our word. The code is public, the threat model lists the weak points, and the browser’s security policy stops the app from contacting any other site. An independent audit has not happened yet.

**Isn’t a web app riskier than a native one?** In one way, yes: whoever serves the code could change it. An installed copy only updates when you agree, and each release can come with checksums. That lowers the risk; it doesn’t remove it.

**How will it make money?** Answer this one yourself. Nothing in the app is paid today.
