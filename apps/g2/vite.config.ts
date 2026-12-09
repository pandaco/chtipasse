import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))

// The Kotlin core, compiled for the browser by libs/web (see ADR 0003)
const core = fileURLToPath(new URL('../../build/js/packages/chtipasse-web/kotlin/chtipasse-web.mjs', import.meta.url))

export default defineConfig({
  resolve: { alias: { '@chtipasse/core': core } },
  // Reachable from the phone on the LAN, at a fixed URL for the simulator and QR codes
  server: { host: true, port: 5173, strictPort: true, fs: { allow: [repoRoot] } },
  worker: { format: 'es' },
  build: { target: 'es2022' },
})
