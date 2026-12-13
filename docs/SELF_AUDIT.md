# Cryptographic Self-Audit (report only)

> **This is a self-review, not an independent audit.** It was performed by
> reading the implementation and its tests. It does not certify the code, the
> browser's Web Crypto implementation, the `hash-wasm` Argon2id build, or any
> hardware authenticator. No code was changed as part of this review.

| Item | Value |
|---|---|
| Date | 2026-12-07 (crypto unchanged for `1.0.0-beta.1`) |
| Branch | `release/beta-polish` |
| Commit reviewed | `4563db8` (Phase 4 complete); crypto files unchanged since |
| Version | `vaultkey@1.0.0-beta.1` |
| Scope | `src/crypto/*`, `src/vault/session.ts`, `src/vault/storage.ts`, `src/unlock/*`, `src/sync/file.ts` |
| Tests relied on | `tests/unit/{aead,kdf,recovery,rotate,session}.test.ts`; E2E `crypto-csp`, `backup`, `security`, `vault-flow` |

## Summary

No high- or critical-severity issue was found. The core design is sound for a
beta: AES-256-GCM with per-message random 96-bit IVs, AAD that binds ciphertexts
to their vault/record/purpose, Argon2id with bounded and stored parameters,
non-extractable derived keys, and fixed error strings. The findings below are
informational or low severity, and most are inherent to running crypto in a
browser.

| ID | Area | Status | Severity | Change made |
|---|---|---|---|---|
| SA-1 | IV/nonce uniqueness | PASS | Info | None |
| SA-2 | AAD binding | PASS | Info | None |
| SA-3 | Key extractability and wiping | PASS (JS limits noted) | Info | None |
| SA-4 | Randomness | PASS | Info | None |
| SA-5 | Constant-time comparisons | PASS (best effort) | Info | None |
| SA-6 | Error handling and leakage | PASS | Info | None |
| SA-7 | Test vectors / malformed input | PARTIAL | Low | None (recommendation R1) |
| SA-8 | Rollback resistance | PARTIAL (known) | Low | None (documented) |
| SA-9 | Plaintext and metadata leakage | PASS (notes) | Info | None |
| SA-10 | Defense-in-depth observations | NOTES | Info | None (recommendations R2–R5) |

## SA-1 — IV / nonce uniqueness

**PASS.** Every `encrypt` call generates a fresh 12-byte IV with
`crypto.getRandomValues` (`src/crypto/aead.ts:27-28`) and never reuses or persists
an IV. Each record save re-encrypts with a new IV (`src/crypto/records.ts:15-18`);
key wrapping uses a fresh IV per wrap (`src/crypto/wrap.ts:95-96,126,177`).

**Assessment.** With random 96-bit IVs, GCM's collision risk is negligible at
vault scale (the birthday bound is around 2³² messages per key, orders of
magnitude above a realistic vault). There is no IV-reuse detector, but none is
needed for this usage.

**Recommendation.** No action. If a future feature bulk-re-encrypts very large
vaults millions of times under one key, revisit (counter-based IVs or a
chunked AEAD construction).

## SA-2 — AAD binding

**PASS.** Additional authenticated data binds every ciphertext to its context:

| Ciphertext | AAD |
|---|---|
| Entry record | `vaultId\|record\|recordId\|version` (`src/crypto/records.ts:17`) |
| Password wrap | `vaultId\|wrap\|password` (`src/crypto/wrap.ts:11,52,126`) |
| Recovery wrap | `vaultId\|wrap\|recovery` (`src/crypto/wrap.ts:11,63,177`) |
| Sync manifest | `vaultId\|manifest\|1` (`src/sync/file.ts:53`) |
| Device unlock | `vaultId\|device` (`src/unlock/device.ts:39`) |

`buildAad` rejects any component containing `|` (`src/crypto/aead.ts:16-19`), so
the concatenation is unambiguous, and `assertHeader` rejects a vault id with `|`
(`src/crypto/wrap.ts:13-22`). A record cannot be moved between vaults, ids or
versions without decryption failing.

**Assessment.** The header's KDF parameters are not themselves AAD, but a wrap
cannot be re-created without the password, and a weakened header adopted from a
sync file is rejected by `assertAdoptsKdfParams` (`src/crypto/kdf.ts:53-56`).

**Recommendation.** If a format v2 is ever designed, consider binding a digest of
the header (including KDF parameters) into the wrap AAD for tighter tamper
evidence. That would be a format change and is out of scope for this beta (R2).

## SA-3 — Key extractability and wiping

**PASS**, with the usual JavaScript caveat.

- Derived keys are imported with `extractable = false`
  (`src/crypto/aead.ts:21-25`), so the Key Encryption Key and Vault Key cannot be
  exported while held as `CryptoKey`s.
- Raw key bytes are wiped in `finally` blocks: the Vault Key
  (`src/crypto/wrap.ts:25-31,100-104`), Argon2 output and derived bytes
  (`src/crypto/kdf.ts:97-101`), recovery payload (`src/crypto/recovery.ts:83-90`),
  re-encrypted plaintext (`src/crypto/records.ts:19-21,27-31`), device PRF secret
  (`src/unlock/device.ts:41-49`), and enrollment key bytes at the caller
  (`src/ui/screens/SecuritySection.tsx:301-315`).
- Locking drops the only session reference to the key
  (`src/vault/session.ts:151-153`).

**Limits (inherent).** JavaScript cannot guarantee that a copy is erased from
memory, and the master password exists as a JS string in UI state before being
encoded to bytes. Garbage collection timing is not controllable.

**Recommendation.** None; the boundaries are already documented in `ct.ts`.

## SA-4 — Randomness

**PASS.** A source search found no `Math.random` or time-derived randomness.
All secrets use `crypto.getRandomValues` (`src/crypto/aead.ts:8-10`):

| Value | Size |
|---|---|
| KDF salt | 16 bytes (`src/crypto/wrap.ts:34`) |
| Vault Key | 32 bytes (`src/crypto/wrap.ts:80`) |
| Recovery payload | 32 bytes (`src/crypto/recovery.ts:9,79`) |
| AEAD IV | 12 bytes (`src/crypto/aead.ts:5,28`) |
| Device PRF salt | 32 bytes (`src/unlock/device.ts:71`) |
| WebAuthn challenge / user id | 32 / 16 bytes (`src/unlock/webauthn.ts:22-23,41`) |

**Recommendation.** None.

## SA-5 — Constant-time comparisons

**PASS (best effort).** The password verifier and the recovery-key checksum are
compared with `constantTimeEqual`, which accumulates differences without
early exit (`src/crypto/ct.ts:6-11`; used at `src/crypto/wrap.ts:48` and
`src/crypto/recovery.ts:72`).

**Limit.** JavaScript engines give no hard timing guarantee; this removes the
obvious first-byte leak, not every microarchitectural side channel.

**Recommendation.** None.

## SA-6 — Error handling and leakage

**PASS.**

- Decryption collapses wrong key, wrong AAD and tampering into one
  `decrypt-failed` error (`src/crypto/aead.ts:39-52`).
- All crypto errors use fixed codes as messages; no secret can appear in an
  error (`src/crypto/errors.ts:13-20`).
- `console` is banned by ESLint in app code (`eslint.config.js:15-16`).
- Wrong password and corrupt wrap are distinguished only to tell the local user
  whether to retry the password; neither reveals key material.

**Recommendation.** None.

## SA-7 — Test vectors and malformed input

**PARTIAL (low).** Unit tests cover AEAD round-trips and tampering
(`tests/unit/aead.test.ts`), KDF bounds and derivation (`kdf.test.ts`), recovery
encode/decode/checksum (`recovery.test.ts`), key rotation (`rotate.test.ts`) and
session flows (`session.test.ts`). Malformed base64 and recovery strings are
rejected rather than throwing unexpected errors (`src/crypto/encoding.ts:15-26`,
`src/crypto/recovery.ts:67-75`).

There are no published external test vectors for the app's use of Argon2id or
AES-GCM (both are platform primitives), and there is no property/fuzz harness.

**Recommendation (R1, post-beta, no wire change).** Add property-style tests for
`fromB64` and `decodeRecoveryKey` (arbitrary strings never crash; only valid
inputs decode) and for `decrypt` on mutated record fields. This strengthens
confidence without touching the format.

## SA-8 — Rollback resistance

**PARTIAL (known and documented).** The sync manifest is encrypted and carries a
monotonic `revision`, a record count and digests (`src/sync/file.ts:34-74,
130-155`). Each device remembers the highest revision it has seen and asks the
user before accepting an older authentic file (`src/sync/service.ts`).

**Gap.** A device that has never seen a newer revision cannot distinguish an
older-but-authentic file from the current one. This is stated in
`docs/THREAT_MODEL.md` (T3) and accepted for the beta.

**Recommendation.** None for beta; a future design could pin a monotonic counter
outside the untrusted store, which web storage cannot do robustly.

## SA-9 — Plaintext and metadata leakage

**PASS, with intended metadata exposure.**

- The header is plaintext by design: vault id, KDF algorithm/parameters/salt, a
  verifier, and two wrapped keys (`src/crypto/types.ts:20-32`). None opens the
  vault without the password or recovery key.
- The record array reveals the **record count** and approximate file size;
  titles, usernames, URLs, notes, timestamps and the manifest are encrypted
  (`src/sync/file.ts:26-32,72`).
- The verifier enables offline password guessing; that is inherent to a local
  password manager and is bounded by Argon2id.
- IndexedDB stores the header, ciphertext records, and a device-local wrapped key
  only (`src/vault/storage.ts:93-99,153-170`). Preferences in `localStorage` are
  non-secret (`src/ui/prefs.ts:1`).
- The activity log stores metadata, not secrets (`src/security/activity.ts`).
- The network policy is `connect-src 'self'`, and an E2E test fails on any
  external request.

**Minor note.** `openManifest` does not explicitly wipe the decrypted manifest
bytes (`src/sync/file.ts:131-134`). Those bytes contain only revision/device/
count/digest/timestamp metadata, not vault items, so the impact is low (R4).

**Recommendation.** None required for beta.

## SA-10 — Defense-in-depth observations

| # | Observation | Assessment | Recommendation |
|---|---|---|---|
| 1 | The Argon2 worker rejects `memKiB <= 0` but not `< 19456` (`src/crypto/argon2.worker.ts:15-21`); the client already enforces `KDF_LIMITS` (`src/crypto/kdf.ts:18-30`). | Not exploitable through the app; defense in depth only. | Optionally mirror the lower bound in the worker (R3). |
| 2 | A fresh worker per KDF call, 60 s timeout, password buffer transferred and caller copy zeroed (`src/crypto/argon2Client.ts:5-50`). | Good; prevents a hostile in-range header from freezing the UI. | None. |
| 3 | Recovery key is 256 random bits + a 24-bit checksum, Crockford Base32, checksum compared in constant time (`src/crypto/recovery.ts:7-13,58-76`). | Typo escape probability ~1 in 16 million; acceptable. | None. |
| 4 | Passwords are NFKC-normalized before KDF (`src/crypto/kdf.ts:58-61`). | Consistent across keyboards/OSes. | None. |
| 5 | Device unlock re-checks the vault id around async biometric prompts (`src/unlock/device.ts:64-79`), and rotates/stales it with the vault. | Correct handling of a concurrent vault replacement. | None. |
| 6 | KDF parameters are stored per vault and bounded (19 MiB–256 MiB, 2–10 passes), with a downgrade guard on sync (`src/crypto/kdf.ts:7-56`). | Can be raised later per vault. | None. |
| 7 | The only export is the encrypted `.vaultkey` file; CSV is import-only (no plaintext export). | No accidental plaintext export path. | None. |

## Recommendations (all post-beta; none applied)

- **R1** — Add property/fuzz tests for base64 and recovery-key decoding, and for
  record decryption on mutated fields. No wire-format change.
- **R2** — In a future format v2, bind a header/KDF digest into the wrap AAD.
  This changes the vault format and needs an explicit owner decision.
- **R3** — Mirror the minimum memory bound in the Argon2 worker for defense in
  depth.
- **R4** — Wipe the decrypted manifest bytes in `openManifest` (metadata only).
- **R5** — Keep the verifier documented as an intentional offline-guessing
  oracle; do not "fix" it without redesigning password checks.

## What this review did not cover

- The correctness or side-channel behavior of the browser's Web Crypto and
  `hash-wasm`/WASM Argon2id implementations.
- Hardware authenticator security and real-device WebAuthn PRF behavior.
- Non-cryptographic application logic (UI state, import/merge semantics beyond
  the manifest checks).
- Dependency source code (covered separately by `npm audit` and
  `docs/DEPENDENCY_UPGRADE_PLAN.md`).
- Any formal verification or external audit.

## Sign-off

At commit `4563db8`, the reviewed cryptographic code matches the design recorded
in `docs/THREAT_MODEL.md`, and no code change is recommended before the beta.
The residual risks in SA-7 and SA-8 should be repeated in the private security
review that precedes any "audited" claim.
