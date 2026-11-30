# Contributing to VaultKey

Thanks for your interest. VaultKey is a security-sensitive, offline-first password manager. Please read this before opening a pull request.

## Ground rules

- **Do not** open public issues for security vulnerabilities — see [SECURITY.md](SECURITY.md).
- **Do not** weaken cryptography, weaken CSP/headers, or introduce a backend without prior discussion in an issue.
- Keep security-sensitive logic out of React components; keep `crypto/`, `vault/`, `sync/`, `security/` pure TypeScript with unit tests.
- No new runtime dependencies without justification.

## Development setup

```powershell
# Node.js 20.19+ or 22.12+
npm ci                 # reproducible install from package-lock.json
npm run dev            # dev server
npm run build          # typecheck + production build
npm run preview        # serve dist at http://localhost:4173
```

The application is a React 18 / TypeScript strict / Vite / Tailwind PWA. Encrypted records live in IndexedDB; keys use Web Crypto and Argon2id in a worker. There is no backend, telemetry, or cloud storage of plaintext.

## Quality gates (must pass before merge)

```powershell
npm run typecheck
npm run lint
npm run lint:actions
npm test
npm run build
npm run build:e2e
npm run audit:prod
npx playwright install chromium
npm run test:e2e
```

There is no coverage script in `package.json`; do not claim coverage was measured unless one is added. `playwright.config.ts` starts `npm run build:e2e` and `npm run preview` automatically; install Chromium once before the first run. The configured projects are desktop Chrome and a 360 px phone viewport.

CI runs these plus CodeQL. Keep tests deterministic; do not weaken assertions to make CI green.

## Commit & PR conventions

- Conventional-ish subject: `type(scope): summary` (e.g. `fix(sync): keep unreadable records on merge`).
- Reference issues with `Fixes #123`.
- Describe **what changed, why, test evidence, and any security impact**.
- Screenshots for UI changes.

## Code style

- TypeScript strict; no `any` in new code without justification.
- No comments explaining *what*; comments explain *why* for non-obvious security decisions.
- Preserve the six-item navigation order in `src/ui/shell/Shell.tsx`: Vault, Overview, Reminders, Generator, Apps, Settings. Reuse screens before adding new ones.

## Adding features

Open an issue first for: new crypto, new auth (online accounts), new storage schemas (migrations), or new network calls. These change the threat model and need explicit review.

## License

By contributing you agree your contributions are licensed under the project's [MIT License](LICENSE).