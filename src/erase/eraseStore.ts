import { createStore } from '../pwa/store'
import type { EraseStage } from './engine'
import type { EraseVerification } from './verify'

export type EraseUiState =
  | { status: 'idle' }
  | { status: 'running'; stage: EraseStage }
  | { status: 'failed'; stage: EraseStage; message: string; verification?: EraseVerification }
  | { status: 'done'; at: number }

export const eraseStore = createStore<EraseUiState>({ status: 'idle' })

export const STAGE_LABELS: Record<EraseStage, string> = {
  marker: 'Preparing to erase',
  lock: 'Locking the vault',
  clipboard: 'Clearing the clipboard',
  'local-storage': 'Clearing saved settings',
  'session-storage': 'Clearing temporary tab data',
  'vault-storage': 'Deleting the vault',
  'reset-session': 'Starting fresh',
  cleanup: 'Removing empty storage',
  caches: 'Clearing the app cache',
  'service-worker': 'Removing the offline worker',
  verify: 'Checking that everything is gone',
  finish: 'Finishing',
}

export function eraseStageLabel(stage: EraseStage): string {
  return STAGE_LABELS[stage]
}
