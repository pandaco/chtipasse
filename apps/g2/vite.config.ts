import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const kotlinModules = fileURLToPath(new URL('../../build/js/node_modules/', import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      // The Kotlin core, compiled for the browser by libs/web (see ADR 0003)
      {
        find: '@chtipasse/core',
        replacement: fileURLToPath(new URL('../../build/js/packages/chtipasse-web/kotlin/chtipasse-web.mjs', import.meta.url)),
      },
      // Europe/Paris only: the full time zone database costs seconds of startup (see src/core/tzdb.ts)
      { find: /^@js-joda\/timezone$/, replacement: fileURLToPath(new URL('./src/core/tzdb.ts', import.meta.url)) },
      // One copy of js-joda for kotlinx-datetime and for src/core/tzdb.ts, or the zones never meet
      { find: /^@js-joda\/(core|timezone)(\/.*)?$/, replacement: `${kotlinModules}@js-joda/$1$2` },
    ],
  },
  // Reachable from the phone on the LAN, at a fixed URL for the simulator and QR codes
  server: { host: true, port: 5173, strictPort: true, fs: { allow: [repoRoot] } },
  worker: { format: 'es' },
  build: { target: 'es2022' },
})
