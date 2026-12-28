import { CryptoError } from '../crypto/errors'
import { SyncError } from '../sync/file'
import { StaleSessionError } from '../vault/storage'

/** Plain-language messages. They never reveal more than the person needs. */
export function describeError(error: unknown): string {
  if (error instanceof CryptoError) {
    switch (error.code) {
      case 'wrong-password':
        return 'That password didn’t work. Check it and try again.'
      case 'invalid-recovery-key':
        return 'That recovery key doesn’t look right. Check for typing mistakes.'
      case 'wrong-recovery-key':
        return 'That recovery key doesn’t belong to this vault.'
      case 'corrupt':
      case 'invalid-header':
        return 'The saved vault looks damaged. If you have a backup, restore it.'
      case 'invalid-input':
        return 'That input wasn’t valid. Check it and try again.'
      case 'decrypt-failed':
        return 'That data couldn’t be read with this vault’s key.'
      case 'kdf-failed':
        return 'VaultKey couldn’t prepare the password check on this device. Try again, or restart VaultKey.'
      case 'kdf-timeout':
        return 'The password check took too long on this device. Try again, or restart VaultKey.'
      case 'weak-header':
        return 'The synced vault uses weaker password settings than this device, so VaultKey won’t adopt them. Open it on the device that changed the password (with the current version) and sync again.'
    }
  }
  if (error instanceof SyncError) {
    switch (error.code) {
      case 'not-a-vault-file':
        return 'That isn’t a VaultKey file.'
      case 'different-vault':
        return 'That file belongs to a different vault, so VaultKey left it alone.'
      case 'altered':
        return 'That file is damaged or has been changed, so VaultKey won’t use it.'
      case 'unreadable':
        return 'VaultKey couldn’t open that file with this vault’s key. It may belong to a different vault.'
      case 'newer-format':
        return 'That file was made by a newer version of VaultKey. Update VaultKey and try again.'
      case 'too-large':
        return 'That file is too large to be a VaultKey file.'
      case 'too-many-records':
        return 'That file has too many entries to be a VaultKey file.'
    }
  }
  if (error instanceof StaleSessionError) return 'This device’s vault was changed in another window, so nothing was saved here. Close VaultKey and open it again to see it.'
  return 'Something went wrong. Please try again.'
}
