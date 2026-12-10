// Regenerates src/core/tzdb-europe-paris.json from the @js-joda/timezone copy the Kotlin build uses.
// Run after upgrading js-joda-timezone: node apps/even/scripts/tzdb-europe-paris.mjs
//
// Why: on its first TimeZone.of, kotlinx-datetime builds the rules of every zone in the database,
// with emulated 64-bit arithmetic. That costs ~0.8 s on a Mac and several seconds on a phone, for a
// network that only ever needs Europe/Paris.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(new URL('../../../build/js/node_modules/', import.meta.url))
const { ZoneRulesProvider } = await import(require.resolve('@js-joda/core'))
await import(require.resolve('@js-joda/timezone'))

const ZONE = 'Europe/Paris'
const full = ZoneRulesProvider.getTzdbData()
const data = {
  version: full.version,
  zones: full.zones.filter((zone) => zone.startsWith(`${ZONE}|`)),
  links: full.links.filter((link) => link.startsWith(`${ZONE}|`)),
  countries: [],
}
const target = fileURLToPath(new URL('../src/core/tzdb-europe-paris.json', import.meta.url))
writeFileSync(target, `${JSON.stringify(data, null, 2)}\n`)
console.log(`${target}: ${data.zones.length} zone, tzdb ${data.version}`)
