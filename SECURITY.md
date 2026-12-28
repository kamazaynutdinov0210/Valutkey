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
- Affected version/commit and Windows version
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
- The Windows program: its window, permissions, bridge to the page and packing (`desktop/`)
- Anything that leaks vault contents, keys or metadata to disk, network, logs or other origins

Out of scope:
- Attacks requiring a fully compromised device (malware or a keylogger running as the user, or a malicious browser extension with page access)
- Physical access to an unlocked device
- Weak user-chosen passwords beyond what the strength meter reports
- Vulnerabilities in third-party cloud-folder providers
- Denial of service through resource exhaustion on the user's own device
- Findings that only affect the web version

## Supported versions

Only the latest tagged release and the `main` branch receive security fixes.

## Safe harbor

Good-faith research that follows this policy, avoids harming other people's data and does not disturb others will not be pursued. Test only against your own vaults.

## Known limitations

- Not independently audited.
- **Not signed.** Windows warns about an unknown publisher. Compare the file with the checksum on the release.
- **No automatic updates.** Security fixes only reach you when you download a newer version.
- Reminders only appear while VaultKey is open.
- Losing **both** the password and the recovery key means the vault **cannot be recovered**. There is no server-side reset.
- VaultKey cannot reliably wipe secrets from memory; it drops them and clears the clipboard on lock, but copies may remain in memory or in the Windows page file.
- A device that has never seen a newer sync file may not detect an older-but-authentic one (rollback is limited without a trusted clock or server).
- **Erase all data on this device** removes what VaultKey stored in its folder. It cannot remove backup files, passkeys held by Windows, copies in other apps, or data on another computer. It checks its own storage afterwards, but not memory, the page file or crash dumps, and deleted bytes may be recoverable from the disk. See [docs/STORAGE_INVENTORY.md](docs/STORAGE_INVENTORY.md).
- VaultKey cannot tell that something else removed its data: it then looks like a first start. Only an encrypted backup can restore it.
- Security depends on the program you run being the real one. Download it only from this project's releases.

See also: [threat model](docs/THREAT_MODEL.md), [QA checklist](docs/QA_CHECKLIST.md), and the [architecture](docs/ARCHITECTURE.md).
