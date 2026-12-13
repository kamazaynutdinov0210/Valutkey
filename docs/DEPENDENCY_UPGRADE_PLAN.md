# Dependency Upgrade Plan

> **Decision: DEFER (DEP-003).** No dependency is upgraded for the public beta.
> This document records what is out of date, the verified constraints, and a
> batched, test-gated path for after the beta ships. It is a plan, not a change.

## 1. Snapshot

| Item | Value |
|---|---|
| Date | 2026-12-08 |
| Branch | `release/beta-polish` |
| Version | `vaultkey@1.0.0-beta.1` |
| Node used for this audit | `26.13.0` (npm `11.20.0`) |
| Supported Node (CI) | 22 and 24 (`.github/workflows/ci.yml`) |
| `engines.node` | `>=22.12.0` |
| Vulnerabilities at this revision | `npm audit` = 0, `npm run audit:prod` = 0 |

No dependency was changed for `1.0.0-beta.1`; the audit gates were re-run for
the release report.

`npm outdated` reports 23 packages behind. "Wanted" equals "Current" for almost
all of them because `package.json` ranges pin to the current major, so
`npm update` cannot move them; every major needs an explicit edit.

Nothing here is a known security advisory — the audit gates are clean. The
motivation is currency and maintenance, not an active vulnerability.

## 2. Policy for this beta

1. **No upgrades during the beta freeze.** The release is a code-frozen,
   test-verified artifact. Upgrading a build tool mid-release changes the
   artifact for no user benefit and invalidates the verification.
2. **No `npm audit fix --force`.** It rewrites majors with no review.
3. **One batch, one PR, one full gate run.** Batching keeps `package-lock.json`
   diffs reviewable and isolates the cause of any regression.
4. **Crypto-adjacent runtime deps change last**, behind a behavior test
   (`@scure/bip39`, `@zxcvbn-ts/*`), because they affect generated output.

## 3. Full `npm outdated` inventory

### 3.1 Safe — same major (Batch A, post-beta)

| Package | Current | Latest | Kind | Risk | Notes |
|---|---|---|---|---|---|
| `@axe-core/playwright` | 4.14.0 | 4.14.1 | patch | Low | Dev-only a11y scanning. |
| `autoprefixer` | 10.6.2 | 10.7.1 | minor | Low | CSS build only. |
| `postcss` | 8.5.32 | 8.5.34 | patch | Low | CSS build only. |
| `typescript-eslint` | 8.73.0 | 8.74.0 | minor | Low | Lint only. |
| `@types/node` | 22.20.5 | 22.20.7 (within 22) | patch | Low | Match the Node 22 CI floor. |
| `@types/react` | 18.3.31 | 18.3.32 (within 18) | patch | Low | Types only. |

The `@types/node` **26** and `@types/react` **19** releases are *different
majors* and are handled in Batches B and E, not here.

### 3.2 Majors — deferred (Batches B–H)

| Package | Current | Latest | Batch | Risk | Why it is deferred |
|---|---|---|---|---|---|
| `react`, `react-dom` | 18.3.1 | 19.3.1 | B | Medium | New JSX/runtime semantics; needs a full UI + a11y pass. |
| `@types/react`, `@types/react-dom` | 18.3.x | 19.3.x | B | Low | Must move together with React 19 (`@types/react-dom@19` peers `@types/react ^19.3.0`). |
| `eslint-plugin-react-hooks` | 5.2.0 | 7.1.1 | B | Medium | Rule-behavior changes across two majors; pair with React 19. |
| `vite` | 7.3.8 | 8.4.1 | C | High | Build engine; `@vitejs/plugin-react@6` requires it. |
| `@vitejs/plugin-react` | 5.2.0 | 6.3.1 | C | High | Peers require `vite ^8` **and** `oxc-transform-react` / Rolldown-era peers. |
| `vitest` | 4.1.12 | 5.1.2 | D | Medium | Peers `vite ^6.4 ‖ ^7 ‖ ^8`; safe after C. |
| `vite-plugin-pwa` | 1.3.0 | 2.0.0 | D | High | Drives the service worker; `injectManifest` config may change. |
| `eslint` | 9.39.5 | 10.16.0 | E | Medium | `engines` raises the floor to `^22.13.0`/`>=24`; config format churn. |
| `@eslint/js` | 9.39.5 | 10.0.1 | E | Low | Must match `eslint`. |
| `globals` | 15.15.0 | 17.15.0 | E | Low | Global name sets only. |
| `tailwindcss` | 3.4.19 | 4.3.5 | F | High | Major rewrite: CSS-first config, `@tailwindcss/postcss`, no `tailwind.config.ts` theme in the same form. |
| `@scure/bip39` | 1.6.0 | 2.4.0 | G | Medium | ESM-only; subpaths gained `.js`; affects the wordlist used for passphrases. |
| `@zxcvbn-ts/core` (+ `language-common`, `language-en`) | 3.0.x | 4.x | H | Medium | Strength engine + dictionaries; verify meter and the large lazy chunk. |
| `typescript` | 5.9.3 | 7.0.2 | **blocked** | High | `typescript-eslint@8.74.0` peers `typescript >=4.8.4 <6.1.0`. TS 7 cannot land until the lint toolchain supports it. |

## 4. Verified constraints (checked against the registry, 2026-12-07)

- `@vitejs/plugin-react@6.3.1` peers: `vite ^8.0.0`, `oxc-transform-react
  >=0.152.0 <0.157.0`, `@rolldown/plugin-babel ^0.1.7 ‖ ^0.2.0 ‖ ^0.3.0`,
  `babel-plugin-react-compiler ^1.0.0`. Vite 8 and this plugin are a coupled
  upgrade, not two independent ones.
- `vite@8.4.1` engines: `^20.19.0 ‖ >=22.12.0` — compatible with the current
  floor.
- `vitest@5.1.2` peers: `vite ^6.4.0 ‖ ^7.0.0 ‖ ^8.0.0`, `@types/node ^22.0.0 ‖
  >=24.0.0` — so `@types/node` should stay on 22/24, not jump to 26.
- `vite-plugin-pwa@2.0.0` peers: `vite ^3.1.0 … ^8.0.0`, `workbox-build
  ^7.4.1`, `workbox-window ^7.4.1`, `@vite-pwa/assets-generator ^1.0.0 ‖
  ^2.0.0`. Current `workbox-*` 7.4.1 already satisfies this.
- `eslint@10.16.0` engines: `^20.19.0 ‖ ^22.13.0 ‖ >=24` — bumping ESLint means
  raising `engines.node` to at least `22.13.0` (or `>=24`).
- `typescript-eslint@8.74.0` peers: `eslint ^8.57.0 ‖ ^9.0.0 ‖ ^10.0.0`,
  `typescript >=4.8.4 <6.1.0` — **the TS 7 blocker**.
- `eslint-plugin-react-hooks@7.1.1` peers: `eslint ^3 … ^10`.
- `@types/react-dom@19.3.0` peers: `@types/react ^19.3.0`.
- `@scure/bip39@2.4.0` exports are ESM-only and named with `.js`
  (`./wordlists/english.js`). v1 used extensionless subpaths
  (`./wordlists/english`). The project imports
  `@scure/bip39/wordlists/english` in `src/generator/wordlist.ts:3`, so this is
  a one-line change — plus a wordlist equality test (below).

## 5. Batched upgrade order (after beta)

Run the full gate set after **each** batch (see §7). Do not combine batches.

- **Batch A — same-major safe bumps.** `@axe-core/playwright`, `autoprefixer`,
  `postcss`, `typescript-eslint`, `@types/node`→22.20.7,
  `@types/react`→18.3.32. Expect zero source changes.
- **Batch B — React 19.** `react`, `react-dom`, `@types/react`,
  `@types/react-dom`, `eslint-plugin-react-hooks`. Fix hook-rule findings;
  re-run the axe sweep in light/dark at desktop and 360 px.
- **Batch C — Vite 8 + `@vitejs/plugin-react` 6.** Move them together. Verify
  `build`, the Argon2 module worker (`worker.format: 'es'`), the emitted
  `dist/_headers`, the `--mode e2e` crypto-check input, and chunk sizes.
- **Batch D — Vitest 5 + `vite-plugin-pwa` 2.** Confirm `injectManifest` still
  emits `sw.js`, the prompt update flow, precache globs, and the existing
  `workbox-build`/`glob` override.
- **Batch E — ESLint 10.** `eslint`, `@eslint/js`, `globals`; raise
  `engines.node` to `22.13.0`. Re-run `lint` and `lint:actions`.
- **Batch F — Tailwind 4.** Highest effort: migrate `tailwind.config.ts` theme
  and the `darkMode` variant to CSS-first config, add `@tailwindcss/postcss`,
  update `postcss.config.js`, and re-run the visual + a11y E2E.
- **Batch G — `@scure/bip39` 2.** Change the import to
  `@scure/bip39/wordlists/english.js`. **Add a checksum test proving the 2048
  English words are byte-identical to v1**, so generated passphrases do not
  change silently.
- **Batch H — `@zxcvbn-ts` 4.** Update the core/common/en trio together; verify
  strength ratings on known passwords and that the dictionary chunk is still
  lazy and offline-cached.
- **TypeScript 7 — blocked.** Land only once `typescript-eslint` (and any other
  TS-consuming tooling) raises its peer upper bound above 6.x. Track that
  release; do not force it with `--legacy-peer-deps`.

## 6. Things that must stay true through every batch

- The vault file format (`formatVersion: 1`, `EncryptedRecord.v: 1`) and key
  hierarchy are unchanged. No batch may touch `src/crypto/*` wire formats.
- CSP/Trusted Types emitted to `dist/_headers` are byte-identical unless the
  batch is explicitly about headers (none are).
- `package-lock.json` is committed and CI runs `npm ci` (not `npm install`).
- No new runtime dependency is added. No dependency is removed without a
  separate, reviewed change.

## 7. Gate checklist per batch

All must pass before merge:

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm test` (baseline 372 unit / 41 files)
5. `npm run lint:actions`
6. `npm audit` (0)
7. `npm run audit:prod` (0)
8. `npm run build`
9. `npx playwright test` (baseline 102 across desktop + 360 px phone)

Record the new totals in `docs/TESTING.md` if a batch legitimately changes
test counts.

## 8. Non-goals

- No upgrades in this beta (DEP-003 = DEFER).
- No `npm audit fix --force`, no `--legacy-peer-deps` to bypass a peer cap.
- No new runtime dependencies and no swap of the crypto stack.
- No TypeScript 7 until its peer constraints allow it.
