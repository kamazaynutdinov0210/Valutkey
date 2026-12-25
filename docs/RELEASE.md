# Release Process

This is the checklist for turning a verified commit into a deployed beta.
It assumes the decisions already made: host = **Cloudflare Pages**, release
label = **"Beta, not independently audited"**.

## 1. Versioning

- The version of record is `version` in `package.json` (`1.0.0-beta.3` today) and
  it is shown in the app footer.
- Git tags are annotated and named `v<version>` (for example `v1.0.0-beta.1`).
- Pre-release suffixes: `-beta.N` for public betas, `-rc.N` for release
  candidates. Do not reuse or move a published tag.
- A version bump is its own commit, separate from feature work.

## 2. Branching

- `main` is deployable at all times.
- Work happens on branches (`feat/…`, `fix/…`, `docs/…`) and lands on `main`
  through a pull request.
- **Never force-push** shared branches and never rewrite published history.
- Never commit secrets. The app needs none at runtime.

## 3. Pre-release gates (all must pass)

Run from a **clean checkout** of the exact commit being released, in this order:

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run lint:actions
npm audit
npm run audit:prod
npm run build
npm run check:headers:file
npx playwright test
```

Expected at this revision:

| Gate | Expected |
|---|---|
| `npm test` | 543 passing, 55 files |
| `npx playwright test` | 201 passing (desktop + 360 px phone) |
| `npm audit` / `audit:prod` | 0 vulnerabilities |
| `check:headers:file` | all checks pass |

Counts may change only for a stated reason (tests added/removed, dependencies
bumped). Record any change in the release notes.

If a gate fails for an unclear reason, stop and investigate. Do not retry blindly
and do not release on a red gate.

## 4. Changelog

`CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/). Before
tagging:

1. Make sure every user-visible change is under `Unreleased`.
2. Rename `Unreleased` to the version and date, or add a new section.
3. Call out breaking changes, data/format notes, and security fixes first.

## 5. Checksums, tag and release notes

`npm run checksums` lists the SHA-256 of every file in `dist/` in `SHA256SUMS.txt`. Attach it to the
release. The same commit, dependencies and `SITE_URL` give the same files, so anyone can build and compare.


```powershell
git switch main
git pull --ff-only
git tag -a v1.0.0-beta.3 -m "VaultKey 1.0.0-beta.3 (beta)"
git push origin v1.0.0-beta.3
```

The notes for the next version are kept ready in [`docs/releases/`](releases/). Create a GitHub Release from the tag
with notes in this shape:

```markdown
## VaultKey <version> — Beta, not independently audited

<One-paragraph summary of what changed.>

### Verification
- Unit: <n> passing (<files> files)
- Browser: <n> passing (desktop + 360 px phone)
- `npm audit` / `npm run audit:prod`: 0 vulnerabilities
- Security headers: `check:headers:file` and live check passed
- Commit: <sha>

### Upgrading
Back up the encrypted `.vaultkey` file before updating. The vault file format is
unchanged unless stated here.

### Known limitations
- Not independently audited.
- Losing both the master password and the recovery key means permanent data loss.
- Real-device QA for passkeys, iOS PWA and cloud-folder providers is pending.
- Background reminders depend on browser limits.

### Security
Report vulnerabilities privately per SECURITY.md. Do not open a public issue.
```

Never put secrets, tokens or personal data in release notes.

## 6. Deploy and verify

1. Deploy `main` per [DEPLOYMENT.md](DEPLOYMENT.md).
2. Run the live check:

   ```powershell
   npm run check:headers -- --url https://your-domain.example
   ```

   or **Actions → Live security headers → Run workflow**.
3. Confirm HTTPS redirect, PWA install/offline, passkey unlock at the real
   origin, and the recovery warning.
4. Attach the results to the release issue.

## 7. Rollback

- Roll back in Cloudflare Pages → Deployments → previous deployment.
- Re-run the live header check.
- Confirm `sw.js` is `no-cache` so clients pick up the rollback.
- Open an issue describing what was rolled back and why.

## 8. Hotfixes

- Branch from `main`, make the smallest safe change, run the full gate set, PR,
  merge, tag a new patch version.
- Security fixes follow [SECURITY.md](../SECURITY.md): coordinate privately,
  credit the reporter if they want, and disclose after a fix is available.

## 9. Owner checklist before the first public beta

- [ ] Beta runs on the temporary `<project>.pages.dev` address; the
      address-change notice is visible in setup, Settings and Help, and
      `docs/DOMAIN_MIGRATION.md` is current. A final domain is **not** required
      for the beta (see [DEPLOYMENT.md](DEPLOYMENT.md)).
- [ ] GitHub private vulnerability reporting is **switched on** (repository settings,
      Security). It was off on 2026-12-23, although `SECURITY.md` and the site rely on it.
- [ ] Cloudflare account 2FA on; members limited.
- [ ] Branch protection on `main` (required CI, no force-push).
- [ ] Clean-checkout gate run recorded.
- [ ] Live header check recorded.
- [ ] Manual QA matrix completed for at least one desktop and one mobile engine.
- [ ] Release notes state "Beta, not independently audited".

## 10. Definition of done

A release is done when the tag exists, the deployment is live, the live header
check passes, the release notes are published with the beta warning and test
counts, and the rollback path has been confirmed.
