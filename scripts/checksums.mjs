// Writes SHA256SUMS.txt for everything in dist/, so a download or a second build can be compared:
//   npm run build && npm run checksums        then, elsewhere: cd dist && sha256sum -c ../SHA256SUMS.txt
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../dist/', import.meta.url)
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('/dist/').pop())
  .sort()
if (files.length === 0) throw new Error('dist/ is empty. Run npm run build first.')
const lines = files.map((file) => `${createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex')}  ${file}`)
writeFileSync(new URL('../SHA256SUMS.txt', import.meta.url), `${lines.join('\n')}\n`)
process.stdout.write(`SHA256SUMS.txt lists ${files.length} files\n`)
