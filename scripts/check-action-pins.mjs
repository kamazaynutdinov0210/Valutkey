import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dirs = ['.github/workflows']
if (existsSync('workflows')) dirs.push('workflows') // catch stray workflow copies outside .github

const files = dirs.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'))
    .map((f) => join(dir, f)),
)
if (files.length === 0) {
  console.error('No workflow files found in .github/workflows')
  process.exit(1)
}

let bad = 0
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*-?\s*uses:\s*(\S+)/)
    if (!match) continue
    const ref = match[1]
    if (ref.startsWith('./')) continue // local composite action
    const at = ref.lastIndexOf('@')
    const sha = at >= 0 ? ref.slice(at + 1) : ''
    if (!/^[0-9a-f]{40}$/.test(sha)) {
      console.error(`${file}: unpinned action reference "${ref}" (expected @<40-hex sha)`)
      bad += 1
    }
  }
}

if (bad > 0) {
  console.error(`${bad} unpinned action reference(s) found`)
  process.exit(1)
}
console.log(`All ${files.length} workflow file(s) reference actions by 40-hex commit SHA.`)
