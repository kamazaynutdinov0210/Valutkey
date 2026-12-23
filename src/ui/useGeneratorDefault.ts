import { useCallback, useEffect, useRef, useState } from 'react'
import { defaultSettings, type GeneratorSettings } from '../generator'
import { readGeneratorDefault, saveGeneratorDefault } from '../vault/generatorDefault'

/** The password style new items start with, read once after unlocking and saved on every change. */
export function useGeneratorDefault(vaultKey?: CryptoKey, vaultId?: string): [GeneratorSettings, (next: GeneratorSettings) => void] {
  const [settings, setSettings] = useState(() => defaultSettings('password'))
  const chosen = useRef(false)
  useEffect(() => {
    if (!vaultKey || !vaultId) return
    let cancelled = false
    chosen.current = false
    void readGeneratorDefault(vaultKey, vaultId).then((saved) => { if (!cancelled && !chosen.current) setSettings(saved) })
    return () => { cancelled = true }
  }, [vaultKey, vaultId])
  const change = useCallback((next: GeneratorSettings) => {
    chosen.current = true // a choice made before the saved one arrives must not be undone by it
    setSettings(next)
    // If it cannot be saved, the choice still counts until the vault locks.
    if (vaultKey && vaultId) void saveGeneratorDefault(next, vaultKey, vaultId).catch(() => undefined)
  }, [vaultKey, vaultId])
  return [settings, change]
}
