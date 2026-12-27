# Release Process

This is the checklist for turning a verified commit into a released beta: two `.exe` files on GitHub, labelled
**"Beta, not independently audited"**. The owner starts every release; nothing is published automatically.

## 1. Versioning

- The version of record is `version` in `package.json` (`1.0.0-beta.3` today) and
  it is shown in the app. `desktop/package.json` must have the same one; a test checks it.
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
npm --prefix desktop ci
npm run desktop:dist
npm run test:desktop
```

Expected at this revision:

| Gate | Expected |
|---|---|
| `npm test` | 550 passing, 56 files |
| `npx playwright test` | 211 passing (desktop + 360 px phone) |
| `npm audit` / `audit:prod` | 0 vulnerabilities |
| `check:headers:file` | all checks pass |
| `npm run test:desktop` | 5 passing |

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

1. In GitHub, open **Actions → Windows app → Run workflow** on `main`. It builds both `.exe` files on a clean Windows
   machine, tests them, and keeps them for a week.
2. Download them, compare with the checksums in the run, and try both on a real computer.
3. Write the checksums: `Get-FileHash *.exe | ForEach-Object { "$($_.Hash.ToLower())  $(Split-Path $_.Path -Leaf)" } > SHA256SUMS.txt`
4. Attach the two `.exe` files and `SHA256SUMS.txt` to the release.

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
- Windows app: the `Windows app` run on this commit passed
- Commit: <sha>

### Upgrading
Back up the encrypted `.vaultkey` file before updating. The vault file format is
unchanged unless stated here.

### Known limitations
- Not independently audited.
- Losing both the master password and the recovery key means permanent data loss.
- Not signed: Windows warns about an unknown publisher.
- Windows Hello and cloud folders still have to be tested on real computers.

### Security
Report vulnerabilities privately per SECURITY.md. Do not open a public issue.
```

Never put secrets, tokens or personal data in release notes.

## 6. Verify the release

1. Download both files from the release page and compare their checksums.
2. On a real Windows 10 or 11 computer: install, make a vault, close, open, unlock, save a backup, uninstall, install again and find the vault.
3. Try *Unlock with this device* (Windows Hello) and a sync file in a cloud folder.

## 7. Withdraw a release

- Mark the release as withdrawn in its notes and delete its `.exe` files. A published tag is never moved.
- People keep the version they have, because VaultKey does not update itself. Say in the notes what they should do.
- Release a fixed version, also for security fixes in Electron: watch its releases.

## 8. Hotfixes

- Branch from `main`, make the smallest safe change, run the full gate set, PR,
  merge, tag a new patch version.
- Security fixes follow [SECURITY.md](../SECURITY.md): coordinate privately,
  credit the reporter if they want, and disclose after a fix is available.

## 9. Owner checklist before the first public beta

- [ ] GitHub private vulnerability reporting is **switched on** (repository settings,
      Security). It was off on 2026-12-23, although `SECURITY.md` relies on it.
- [ ] GitHub account 2FA on.
- [ ] Branch protection on `main` (required CI, no force-push).
- [ ] Clean-checkout gate run recorded.
- [ ] Both `.exe` files tried on a real Windows computer, with Windows Hello and a cloud folder.
- [ ] The terms and the privacy notice (`src/legal.ts`) read by someone who knows the law where you live. They name only
      KAMAZAY and GitHub; some countries ask for a real name and address.
- [ ] Decided whether to buy a signing certificate. Without one, Windows warns every new user.
- [ ] Release notes state "Beta, not independently audited".

## 10. Definition of done

A release is done when the tag exists, both files and their checksums are attached and tried on a real computer, and
the release notes are published with the beta warning and test counts.
