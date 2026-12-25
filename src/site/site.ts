import '../index.css'
import './site.css'
import { defaultSettings, generate } from '../generator'
import { fillTo } from '../ui/range'
import { applyMotion, forgetOldTheme, getReduceMotion } from '../ui/prefs'

// The public pages (about, privacy, terms). They share the app's styles and generator but never open the vault.
forgetOldTheme()
applyMotion(getReduceMotion())

const part = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[data-demo="${name}"]`)
const value = part('value')
const range = part<HTMLInputElement>('range')
const length = part('length')
const note = part('note')
const make = part<HTMLButtonElement>('make')

if (value && range && length && note && make) {
  const draw = () => {
    const made = generate({ ...defaultSettings('password'), length: range.valueAsNumber } as ReturnType<typeof defaultSettings>)
    value.textContent = made.value
    length.textContent = range.value
    range.style.setProperty('--fill', fillTo(range.valueAsNumber, Number(range.min), Number(range.max)))
    return made
  }
  range.addEventListener('input', draw)
  make.addEventListener('click', () => {
    // The status is read aloud, so it never contains the password itself.
    note.textContent = `Made a new one, picked from about 2^${Math.floor(draw().entropyBits)} possible passwords.`
  })
  draw()
}
