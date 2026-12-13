import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// The erase fault hook exists only in the Playwright build (`vite build --mode e2e`).
// This check fails if a normal production build ever ships it.
const root = 'dist'
const needle = '__vaultkeyEraseFault'

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

let bad = 0
for (const file of files(root)) {
  if (!/\.(js|mjs|html|css)$/.test(file)) continue
  if (readFileSync(file, 'utf8').includes(needle)) {
    console.error(`${file}: contains the E2E-only erase fault hook`)
    bad += 1
  }
}

if (bad > 0) process.exit(1)
console.log(`No E2E-only erase hook in ${root}.`)
