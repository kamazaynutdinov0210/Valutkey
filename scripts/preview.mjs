// Serves dist/ with the real security headers (from vite.config.ts) on port 4173.
// Prefers the IPv6 wildcard "::" (dual-stack, so both http://localhost and http://127.0.0.1 work),
// and falls back to 0.0.0.0 on machines without IPv6 (some Docker, CI and WSL setups), where
// binding "::" fails with EAFNOSUPPORT.
import { createServer } from 'node:net'
import { preview } from 'vite'

function canBind(host) {
  return new Promise((resolve) => {
    const probe = createServer()
    probe.once('error', () => resolve(false))
    probe.listen({ host, port: 0 }, () => probe.close(() => resolve(true)))
  })
}

const host = (await canBind('::')) ? '::' : '0.0.0.0'
const server = await preview({ preview: { port: 4173, strictPort: true, host } })
server.printUrls()
