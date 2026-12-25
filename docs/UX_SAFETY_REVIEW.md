# UX and safety review — beta polish

> **Scope:** a persona-based walkthrough of the app as a non-expert user, plus a
> safety pass over the user-facing paths. **Not** a security audit and **not** a
> usability study with real people. Crypto, the vault format and the key
> hierarchy were read-only for this pass; anything that would need them is under
> “Needs owner decision”.
>
> **Branch:** `release/beta-polish` (from `release/beta-prep` at `caa4cf5`).
> **Build:** `1.0.0-beta.1`. **Date:** 2026-12-08.

## 1. Method

- Read the user-facing code and copy (`src/ui/**`, `src/vault/**`), then walked
  the journeys below in a production build with Playwright at **1280 px desktop**
  and **360 px phone**, in light and dark mode.
- Checked each journey against a plain-language rule: *could a careful
  non-expert finish it without losing data or being misled?*
- Ran axe (WCAG 2.2 A/AA) on every screen at both widths and both themes, and the
  44 px tap-target check.
- Screenshots: `docs/ux-review/` (desktop and 360 px).
- The light look existed when this review was made and was removed later. Later runs cover the one dark look.
- Evidence below is code plus the named automated test. Claims about real
  devices, DNS or other people are explicitly not made.

## 2. Verdicts

### Journeys

| ID | Journey | Before | Now | Evidence |
|---|---|---|---|---|
| S1 | First run: understand what this is and create a vault | Pass with caveats | **Pass** | Setup beta notice, “How VaultKey works” explainer, temporary-address notice; `ux-safety.spec.ts` |
| S2 | Save the recovery key and prove it was saved | **Fail** — a checkbox could be clicked without saving anything | **Pass** | Last-four-characters proof, copy, download, loss explanation; `RecoveryKeyPanel.tsx`, `ux-safety.spec.ts` |
| S3 | Unlock, including after forgetting the password | Pass | **Pass** | `vault-flow.spec.ts`, `security.spec.ts` |
| S4 | Add, find, reveal, copy and edit a password | Pass | **Pass** | `entries.spec.ts`; clipboard countdown added |
| S5 | Delete something by mistake | **Fail** — irreversible, with no undo | **Pass** | In-page confirmation, safe default, 10-second Undo; `entries.spec.ts` |
| S6 | Back up, restore on a new device, move address | Pass with caveats | **Pass** | `backup.spec.ts`, `domain-migration.spec.ts` |
| S7 | Understand whether a save worked | **Fail** — no save state | **Pass** | `SaveStatus` in the shell; saving / saved / not saved |
| S8 | Notice a stale backup | **Fail** — only shown if you opened the right card | **Pass** | 30-day warning on Overview with a “Save a backup” button; `dashboard.test.ts` |
| S9 | Get help or check the address before typing a password | **Fail** — no help, no address shown | **Pass** | Always-available Help, address section, phishing guidance, migration steps; `ux-safety.spec.ts` |
| S10 | Move to a new address safely | **Fail** — not documented in-app or in docs | **Pass** | `docs/DOMAIN_MIGRATION.md`, Help section, two-origin browser test |

### Safety checks

| ID | Check | Verdict | Evidence |
|---|---|---|---|
| C1 | No hard-coded production origin in app, CSP, SW, manifest or tests | **Pass** | Origin-independent scan; `webauthn.ts` has no RP `id`; manifest `start_url`/`scope` are `/`; CSP is `'self'` only; `domain-migration.spec.ts` runs two origins |
| C2 | Temporary address is disclosed everywhere it matters | **Pass** | Setup, Settings footer, Help, README, user guide, privacy note; `isTemporaryAddress` single switch in `src/config.ts` |
| C3 | Destructive actions need an explicit confirmation | **Pass** | Delete item (dialog + undo), replace vault (warning + checkbox + danger button), import (preview + explicit “Import selected”) |
| C4 | Losing the recovery key is explained before it is too late | **Pass** | Recovery panel warning, Setup explainer, Help, user guide, README, `SECURITY.md` |
| C5 | No plaintext export exists | **Pass (nothing to warn about)** | Backups/sync are encrypted `.vaultkey`; CSV is import-only; README states this |
| C6 | Clipboard exposure is visible and time-limited | **Pass** | Clear after a chosen time (30 s by default), live countdown, cleared on lock; `clipboard.test.ts` |
| C7 | Locking is reachable and automatic | **Pass** | Lock in navigation, “Lock now” in Settings, 5-minute default, check on return, `pagehide`; `vault-flow.spec.ts`, `idleLock.test.ts` |
| C8 | Save and load failures are shown honestly | **Pass** | `SaveStatus`, vault error screen, import/backup error text; no silent success |
| C9 | Accessibility holds after the changes | **Pass** | axe green on every screen, both widths, light and dark; 44 px targets; focus/dialog tests |
| C10 | Legacy vaults still open | **Pass** | Read-compatibility test for a record that still carries automation fields; `entries.test.ts` |

## 3. Findings fixed in this pass

| ID | Priority | Finding | Fix |
|---|---|---|---|
| UX-01 | **P0** | Recovery key could be “confirmed” with a checkbox without saving it | Re-type the last four characters; copy, download and a loss explanation |
| UX-02 | **P0** | Deleting an entry was permanent with no undo | Safe-default dialog plus a 10-second Undo banner |
| UX-03 | **P1** | No save feedback, so a failed write looked like success | Honest saving / saved / failed status in the shell |
| UX-04 | **P1** | No backup reminder; a stale backup was easy to miss | 30-day warning on Overview with a direct action |
| UX-05 | **P1** | Clipboard clear was only promised in small print | Live countdown banner, cleared on lock |
| UX-06 | **P1** | No in-app help or way to check the address | Help on every screen, address + phishing + migration guidance |
| UX-07 | **P1** | No onboarding for someone who has never used a password manager | First-run explainer and plain-language Help |
| UX-08 | **P1** | Temporary address not disclosed consistently | Single switch, notices in setup, settings, help and docs |
| UX-09 | **P1** | Moving address had no documented safe path | Migration guide and a two-origin browser test |
| UX-10 | **P2** | Lock control was buried in Settings | Lock in the navigation (desktop sidebar and phone bar) |
| UX-11 | **P2** | Import copy did not say when data is written | “Nothing is saved until you press Import selected” |
| UX-12 | **P2** | Security policy had a placeholder email and missing limits | GitHub private reporting only; memory-wipe, rollback and address limits added |

## 4. Needs owner decision (not changed)

These would touch crypto, the vault format or the key hierarchy, so they were not
implemented:

- **Recovery-key print layout.** A dedicated print stylesheet would need a review
  of what else can appear on the printed page. The panel currently offers copy
  and download instead.
- **Automatic backup to a cloud folder without a file picker.** Browser
  permission and format constraints; out of scope for this pass.
- **Changing the auto-lock default below one minute.** A product decision; one
  minute is the smallest choice today.

> **Follow-up:** a safe **Erase all data on this device** action was subsequently
> approved and implemented on `release/beta-erase` without changing crypto, the
> vault format or the key hierarchy. It deletes the existing storage layer only,
> after locking and with a typed confirmation, and documents what it cannot
> remove. See `docs/STORAGE_INVENTORY.md`.

## 5. Could not evaluate

- Real passkeys/biometrics on physical devices, iOS/Safari PWA behaviour, and
  real cloud-folder providers. The repo tests use Chromium's virtual
  authenticator and local files only.
- Real users, comprehension and task success. `docs/USABILITY_TEST_PLAN.md`
  defines the protocol; it has not been run.
- A real DNS move, Cloudflare project creation, certificate issuance and the
  60-day old-address window. Those are owner/manual steps in
  `docs/DOMAIN_MIGRATION.md`.
- An independent security audit. Nothing here substitutes for one.

## 6. Residual risks (accepted for the beta)

- The address is temporary; people who ignore the notices can lose local data if
  they clear the old address without a backup.
- A copied password can be read by another app before it is cleared.
- Browser memory cannot be reliably wiped; the app drops references and wipes
  what it can.
- A device that has never seen a newer sync file may not detect an older but
  authentic one.
- Background reminders depend on browser limits.
