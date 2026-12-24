// Writes SHA256SUMS.txt for everything in dist/, so a download or a second build can be compared:
//   npm run build && npm run checksums        then: cd dist && sha256sum -c ../SHA256SUMS.txt
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(dist, join(f.parentPath, f.name)).replaceAll('\\', '/'))
  .sort()
if (files.length === 0) throw new Error('dist/ is empty. Run npm run build first.')
const lines = files.map((file) => `${createHash('sha256').update(readFileSync(join(dist, file))).digest('hex')}  ${file}`)
writeFileSync(fileURLToPath(new URL('../SHA256SUMS.txt', import.meta.url)), `${lines.join('\n')}\n`)
process.stdout.write(`SHA256SUMS.txt lists ${files.length} files\n`)
