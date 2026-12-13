# Security Policy

## Project status

VaultKey is a **beta** release. It has **not been independently audited**.
Passing tests, linting and dependency audits are not a substitute for a security audit.
Do not store anything you cannot afford to lose or have exposed until an independent review exists.

## Reporting a vulnerability

Please report vulnerabilities **privately**. Do not open a public issue.

Use GitHub private vulnerability reporting (Repository → Security → "Report a vulnerability").
There is no security email address; GitHub private reporting is the only supported channel.

Please include:
- A description and the impact
- Steps to reproduce, or a proof of concept
- Affected version/commit and browser/OS
- Whether you want to be credited

### What to expect

| Step | Target |
|---|---|
| Acknowledgement | within 3 days |
| Initial assessment | within 7 days |
| Fix or mitigation plan | within 30 days for high/critical |
| Public disclosure | coordinated with you, after a fix is available |

These are good-faith targets from a small project, not contractual guarantees.

## Scope

In scope:
- Cryptographic design and implementation (key derivation, key wrapping, AAD binding, encryption, recovery key handling)
- Vault storage, export/import, atomic writes and corruption handling
- Authentication flows (password, passkey/biometric unlock, recovery)
- Content Security Policy, Trusted Types and security headers
- Service worker and PWA update/caching behavior
- Anything that leaks vault contents, keys or metadata to disk, network, logs or other origins

Out of scope:
- Attacks requiring a fully compromised device (malware or a keylogger running as the user, or a malicious browser extension with page access)
- Physical access to an unlocked device
- Weak user-chosen passwords beyond what the strength meter reports
- Vulnerabilities in third-party cloud-folder providers
- Denial of service through resource exhaustion on the user's own device
- Findings that only affect unsupported browsers

## Supported versions

Only the latest tagged release and the `main` branch receive security fixes.

## Safe harbor

Good-faith research that follows this policy, avoids harming other people's data and does not degrade a public deployment will not be pursued. Test only against your own vaults and your own deployments.

## Known limitations

- Not independently audited.
- Reminders depend on browser background-execution limits and may not fire reliably when the app is closed or the device is asleep.
- Losing **both** the password and the recovery key means the vault **cannot be recovered**. There is no server-side reset.
- Browser JavaScript cannot reliably wipe secrets from memory; the app drops references and clears the clipboard on lock, but the browser may retain copies in memory or swap.
- A device that has never seen a newer sync file may not detect an older-but-authentic one (rollback is limited without a trusted clock or server).
- **Erase all data on this device** removes this origin's storage (IndexedDB, `localStorage`, `sessionStorage`, Cache Storage, service workers) in this browser profile. It cannot remove downloaded or cloud-synced backup files, passkeys held by the operating system/authenticator, copies in other apps, browser history/downloads, or data in another browser/device. See [docs/STORAGE_INVENTORY.md](docs/STORAGE_INVENTORY.md).
- Erase verification covers only what the browser exposes. It cannot verify memory, swap, crash dumps, OS passkeys or files outside the origin.
- Persistent storage (`navigator.storage.persist()`) is a request, not a guarantee. The app cannot detect a silent eviction: a vault that disappears while closed looks like a first run. Only an encrypted backup can restore it.
- After an erase the service worker is unregistered and caches are deleted on purpose. The first reload needs a network connection; the app re-registers the worker and remains installable.
- The current beta address may change. Storage and passkeys are bound to the exact origin, so a move means restoring from a backup. See [docs/DOMAIN_MIGRATION.md](docs/DOMAIN_MIGRATION.md).
- Security depends on the integrity of the served application code; always use the official, HTTPS-only deployment and check the address before typing your master password.

See also: [threat model](docs/THREAT_MODEL.md), [QA checklist](docs/QA_CHECKLIST.md), and the [architecture](docs/ARCHITECTURE.md).
