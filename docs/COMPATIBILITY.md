# Compatibility & Performance (M17)

## Windows program

| | |
|---|---|
| Windows 10 and 11, 64-bit (x64) | Supported. Built and started on Windows Server 2025 by GitHub Actions |
| Windows on ARM | Should run through Windows' own emulation; not tested |
| Windows 32-bit, macOS, Linux, phones | No version |
| Sync file in a cloud folder, scheduled backups | Yes; still to be tested with each provider |
| Unlock with Windows Hello | Needs passkey PRF support in Windows; **not tested on a real computer yet**. The button only shows where Windows offers it |
| Reminders | While VaultKey is open |

The program brings its own Chromium, so the browser on the computer does not matter. The rest of this page is about the
web version, which is only used for development and tests.

## Browser / OS support (expected)
| Capability | Chromium (Chrome/Edge, desktop/Android) | Firefox | Safari (macOS/iOS/iPadOS) |
|---|---|---|---|
| Core vault (Web Crypto AES-GCM/HKDF, IndexedDB, Argon2id WASM worker) | Yes | Yes (modern) | Yes (modern) |
| PWA install | Yes (prompt/manual) | Manual/limited | Add to Home Screen |
| Offline (service worker precache) | Yes | Yes (modern) | Yes (with PWA limits) |
| Trusted Types script-URL policy | Yes (capability check; strict CSP tested) | Ignored where unsupported; existing CSP still applies | Ignored where unsupported; existing CSP still applies |
| Folder/cloud sync (File System Access API) | Yes on supported desktop Chromium | No (use manual backup merge) | No (use manual backup merge) |
| Scheduled automatic backups | Same requirement as folder sync; in-app only | No (use manual backups) | No (use manual backups) |
| WebAuthn PRF device unlock | Partial (platform/authenticator dependent) | Limited | Limited/device dependent |
| Background reminder checks (Periodic Background Sync) | Limited (installed app, browser-dependent) | No | No |
| Clipboard auto-clear | Supported with restrictions | Supported with restrictions | Supported with restrictions |

> Real-device verification for passkeys/biometrics, cloud-folder providers (Dropbox/OneDrive/iCloud/Google Drive), iOS PWA behavior, and offline/background timing is still required.

## Performance notes
- Vault entries decrypt on unlock into in-memory session state and are dropped on lock. Nothing is sent to a server. Search/filter/sort run over decrypted in-memory entries only.
- M17: vault list derivations (`tags`, `categories`, filtered/sorted results) are memoized to reduce unnecessary recomputation during UI updates.
- Entry list renders filtered items in batches of 200 with a “Show next 200” control, so very large vaults do not mount every row at once. Every item remains reachable by keyboard; full windowed virtualization is not used.
- Password strength (zxcvbn) and Argon2id are compute-intensive by design; KDF runs in a worker and UI shows busy states. Typed-password strength is scored on the first 100 characters only: a 1024-character password takes about 10 seconds to score in full locally. For longer passwords the meter states that the rating is a lower bound and the true strength may be higher.
- Build is chunk-split by Vite/Rollup; precache payload reported at build time (~2 MB across 18 entries). The heavy zxcvbn core and dictionaries are already lazy-loaded on first typed-password rating and precached for offline use. Further splitting was reviewed and not adopted: more precache entries add request and cache complexity without a measured benefit, and every dynamic chunk must remain precached or the strength meter breaks offline.

## Reliability / storage
- IndexedDB persistence is best-effort unless the browser grants durable storage (Settings → “Protect my data” / install). Browsers may evict data under pressure (Safari ITP notable). Regular encrypted backups are required.
- Sync is merge-based with integrity-checked manifests; in a conflict the newest version stays, the older password goes to its history, and any other content only the older version had is saved as its own item, “(other version)”. One-device-at-a-time sync recommended; let cloud uploads finish before syncing another device. Scheduled backups reuse the chosen sync file and only run while the app is open and unlocked.

## Build toolchain (M18)
- Node.js **22.12+** is required by Vite 7 / Vitest 4 / vite-plugin-pwa 1.3 (verified on Node 26).
- Node 20 reached EOL 2026-04-30 and is no longer supported.
- Upgraded dev toolchain: Vite 7.3, Vitest 4.1, `@vitejs/plugin-react` 5.2, vite-plugin-pwa 1.3, ESLint 9.39, `typescript-eslint` 8.72, TypeScript 5.9, Playwright 1.65.
- TypeScript is kept on 5.9 because `typescript-eslint` 8.x supports `<6.1.0` (TypeScript 7 is not yet compatible).
- Playwright browsers: `npx playwright install chromium` for the active Playwright version.
