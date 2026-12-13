import type { VaultHeader } from '../crypto/types'

export interface HeaderMergeResult {
  header: VaultHeader
  passwordFromRemote: boolean
  recoveryFromRemote: boolean
  /** True if the remote carried a header timestamp beyond now + tolerance;
   * those fields are not adopted automatically (clock skew / future clock). */
  clockSkew: boolean
}

/** A device clock may be slightly ahead; tolerate it, but never let a
 * timestamp further in the future win automatically. */
export const HEADER_FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000 // 24 h

function isFuture(ms: number, now: number): boolean {
  return ms > now + HEADER_FUTURE_TOLERANCE_MS
}

function pChanged(h: VaultHeader): number {
  return h.passwordChangedAt ?? h.changedAt ?? 0
}
function rChanged(h: VaultHeader): number {
  return h.recoveryChangedAt ?? h.changedAt ?? 0
}

/** Kept as an alias: both names are used by callers/tests for the same 24h tolerance. */
export const MAX_CLOCK_SKEW_MS = HEADER_FUTURE_TOLERANCE_MS

export function mergeHeaders(local: VaultHeader, remote: VaultHeader, now: number = Date.now()): HeaderMergeResult {
  if (local.vaultId !== remote.vaultId) throw new Error('vault-id-mismatch')
  if (local.formatVersion !== remote.formatVersion) throw new Error('format-version-mismatch')

  const localP = pChanged(local)
  const remoteP = pChanged(remote)
  const localR = rChanged(local)
  const remoteR = rChanged(remote)

  const remotePFuture = isFuture(remoteP, now)
  const remoteRFuture = isFuture(remoteR, now)
  const clockSkew = remotePFuture || remoteRFuture

  // A future remote timestamp can never win: clamp it so the comparison below
  // treats it as absent. This keeps a clock-skewed (or malicious) device from
  // hijacking the password/recovery group.
  const effectiveRemoteP = remotePFuture ? -1 : remoteP
  const effectiveRemoteR = remoteRFuture ? -1 : remoteR

  let passwordFromRemote = false
  let recoveryFromRemote = false

  const header: VaultHeader = { ...local }

  // password group (SYNC-001: a remote timestamp too far in the future does not auto-win)
  if (effectiveRemoteP > localP) {
    passwordFromRemote = true
  } else if (effectiveRemoteP === localP) {
    // deterministic tie-break by verifier
    if (remote.verifier !== local.verifier && remote.verifier > local.verifier) passwordFromRemote = true
  }
  if (passwordFromRemote && !remotePFuture) {
    header.kdf = remote.kdf
    header.verifier = remote.verifier
    header.wrapped = { ...header.wrapped, password: remote.wrapped.password }
    header.passwordChangedAt = remote.passwordChangedAt ?? remote.changedAt
  } else {
    header.passwordChangedAt = local.passwordChangedAt ?? local.changedAt
  }

  // recovery group
  if (effectiveRemoteR > localR) {
    recoveryFromRemote = true
  } else if (effectiveRemoteR === localR) {
    if (remote.wrapped.recovery.ct !== local.wrapped.recovery.ct && remote.wrapped.recovery.ct > local.wrapped.recovery.ct) recoveryFromRemote = true
  }
  if (recoveryFromRemote && !remoteRFuture) {
    header.wrapped = { ...header.wrapped, recovery: remote.wrapped.recovery }
    header.recoveryChangedAt = remote.recoveryChangedAt ?? remote.changedAt
  } else {
    header.recoveryChangedAt = local.recoveryChangedAt ?? local.changedAt
  }

  header.changedAt = Math.max(header.passwordChangedAt ?? 0, header.recoveryChangedAt ?? 0)
  return { header, passwordFromRemote, recoveryFromRemote, clockSkew }
}
