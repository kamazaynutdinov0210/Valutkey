import type { Argon2Fn, EncryptedRecord, VaultHeader } from '../crypto/types'
import { unlockWithPassword, unlockWithRecovery } from '../crypto/wrap'
import type { Session } from '../vault/session'
import type { RecordStorage } from '../vault/storage'
import { openManifest, parseVaultFile, type Manifest, type VaultFile } from './file'
import type { SyncStateStore } from './service'

export type Secret = { password: string } | { recoveryKey: string }

/** Non-secret details shown before a destructive replacement. Parsing alone proves no authenticity. */
export function previewBackup(text: string): { vaultId: string; recordCount: number } {
  const file = parseVaultFile(text)
  return { vaultId: file.header.vaultId, recordCount: file.records.length }
}

/**
 * Opens a backup file: the password or recovery key must unlock the file's own header, and the file must
 * pass its integrity check. Nothing is written anywhere.
 */
export async function openBackup(text: string, secret: Secret, argon2: Argon2Fn): Promise<{ file: VaultFile; vaultKey: CryptoKey; manifest: Manifest }> {
  const file = parseVaultFile(text)
  const vaultKey =
    'password' in secret
      ? await unlockWithPassword(argon2, secret.password, file.header)
      : await unlockWithRecovery(secret.recoveryKey, file.header)
  return { file, vaultKey, manifest: await openManifest(vaultKey, file) }
}

/** Sets up this device from a backup file (a new device, or after the browser cleared its data). */
export async function restoreFromText(input: {
  text: string
  secret: Secret
  argon2: Argon2Fn
  records: RecordStorage
  state: SyncStateStore
  session: Pick<Session, 'adoptVault'> & Partial<Pick<Session, 'replaceVault'>>
  newId?: () => string
  beforeCommit?: () => Promise<void>
}): Promise<void> {
  const { file, vaultKey, manifest } = await openBackup(input.text, input.secret, input.argon2)
  await input.beforeCommit?.()
  if (input.session.replaceVault) {
    await input.session.replaceVault({ header: file.header, vaultKey, records: file.records })
  } else {
    // Fallback for limited session implementations (tests): clear + write records, then save header last.
    await input.records.clear()
    await input.records.putMany(file.records)
    await input.session.adoptVault(file.header, vaultKey)
  }
  await input.state.save({ deviceId: (input.newId ?? (() => crypto.randomUUID()))(), revision: manifest.revision, lastSyncedAt: null, sharedAt: Math.min(manifest.writtenAt, Date.now()) })
}

/**
 * Replaces the vault on this device with the one in a file (for example after another device made a new
 * vault key). Everything on this device that is not in the file is lost, so the caller must ask first.
 */
export async function replaceFromText(input: {
  text: string
  secret: Secret
  argon2: Argon2Fn
  state: SyncStateStore
  session: Pick<Session, 'replaceVault'>
  afterReplace?: () => Promise<void> // for example: forget device-local bindings
  newId?: () => string
}): Promise<{ header: VaultHeader; records: EncryptedRecord[] }> {
  const { file, vaultKey, manifest } = await openBackup(input.text, input.secret, input.argon2)
  await input.session.replaceVault({ header: file.header, vaultKey, records: file.records })
  await input.state.save({ deviceId: (input.newId ?? (() => crypto.randomUUID()))(), revision: manifest.revision, lastSyncedAt: null, sharedAt: Math.min(manifest.writtenAt, Date.now()) })
  await input.afterReplace?.()
  return { header: file.header, records: file.records }
}
