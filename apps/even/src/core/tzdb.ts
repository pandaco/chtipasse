// Stands in for '@js-joda/timezone' in the bundle (see vite.config.ts): the same provider, loaded
// with Europe/Paris only instead of every zone (see scripts/tzdb-europe-paris.mjs)
// oxlint-disable-next-line import/no-unassigned-import -- registers the zone provider, exports nothing we use
import '@js-joda/timezone/dist/js-joda-timezone-empty.esm.js'
import { ZoneRulesProvider } from '@js-joda/core'
import data from './tzdb-europe-paris.json'

;(ZoneRulesProvider as unknown as { loadTzdbData(tzdb: typeof data): void }).loadTzdbData(data)
