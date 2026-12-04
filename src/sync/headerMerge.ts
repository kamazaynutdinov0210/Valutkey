import type { VaultHeader } from '../crypto/types'

export interface HeaderMergeResult {
  header: VaultHeader
  passwordFromRemote: boolean
  recoveryFromRemote: boolean
}

function pChanged(h: VaultHeader): number {
  return h.passwordChangedAt ?? h.changedAt ?? 0
}
function rChanged(h: VaultHeader): number {
  return h.recoveryChangedAt ?? h.changedAt ?? 0
}

export const MAX_CLOCK_SKEW_MS = 86_400_000 // 24h tolerance for slightly-fast clocks

export function mergeHeaders(local: VaultHeader, remote: VaultHeader, now: number = Date.now()): HeaderMergeResult {
  if (local.vaultId !== remote.vaultId) throw new Error('vault-id-mismatch')
  if (local.formatVersion !== remote.formatVersion) throw new Error('format-version-mismatch')

  const localP = pChanged(local)
  const remoteP = pChanged(remote)
  const localR = rChanged(local)
  const remoteR = rChanged(remote)

  let passwordFromRemote = false
  let recoveryFromRemote = false

  const header: VaultHeader = { ...local }

  // password group (SYNC-001: a remote timestamp too far in the future does not auto-win)
  const remotePFuture = remoteP > now + MAX_CLOCK_SKEW_MS
  const remoteRFuture = remoteR > now + MAX_CLOCK_SKEW_MS
  if (remoteP > localP && !remotePFuture) {
    passwordFromRemote = true
  } else if (remoteP === localP && !remotePFuture) {
    // deterministic tie-break by verifier
    if (remote.verifier !== local.verifier && remote.verifier > local.verifier) passwordFromRemote = true
  }
  if (passwordFromRemote) {
    header.kdf = remote.kdf
    header.verifier = remote.verifier
    header.wrapped = { ...header.wrapped, password: remote.wrapped.password }
    header.passwordChangedAt = remote.passwordChangedAt ?? remote.changedAt
  } else {
    header.passwordChangedAt = local.passwordChangedAt ?? local.changedAt
  }

  // recovery group
  if (remoteR > localR && !remoteRFuture) {
    recoveryFromRemote = true
  } else if (remoteR === localR && !remoteRFuture) {
    if (remote.wrapped.recovery.ct !== local.wrapped.recovery.ct && remote.wrapped.recovery.ct > local.wrapped.recovery.ct) recoveryFromRemote = true
  }
  if (recoveryFromRemote) {
    header.wrapped = { ...header.wrapped, recovery: remote.wrapped.recovery }
    header.recoveryChangedAt = remote.recoveryChangedAt ?? remote.changedAt
  } else {
    header.recoveryChangedAt = local.recoveryChangedAt ?? local.changedAt
  }

  header.changedAt = Math.max(header.passwordChangedAt ?? 0, header.recoveryChangedAt ?? 0)
  return { header, passwordFromRemote, recoveryFromRemote }
}