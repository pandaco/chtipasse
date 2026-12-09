// Turns a core answer into short glasses text: no emoji (the glasses font has none), a few
// lines that fit 576 × 288 at the fixed 27 px line height, the time left before the clock time.
import type {
  BikeStation,
  BikeStationsResponse,
  ChtiResponse,
  DeparturesResponse,
  Direction,
  ErrorResponse,
  NearbyResponse,
  StopDeparturesResponse,
  StopsResponse,
  Warning,
} from './core/responses.ts'
import type { Pictogram } from './favorites.ts'
import type { Strings } from './i18n.ts'

/** What the answer view shows */
export interface Answer {
  pictogram: Pictogram | null
  title: string
  subtitle: string
  /** At most BODY_LINES lines */
  body: string
  /** Legend or warning shown under the body */
  note: string
}

export const BODY_LINES = 7
const NAME_CHARS = 30
const TIMES_SHOWN = 3
const REALTIME = '●'
const SCHEDULED = '○'

/** Cuts a name to fit one line, with an ellipsis */
export function clip(text: string, max = NAME_CHARS): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

/** "4 min ●" within the hour, "13 h 35 ○" beyond */
export function departureTime(dep: { time: string; minutes: number; realtime: boolean }, t: Strings): string {
  const when = dep.minutes < 60 ? t.inMinutes(dep.minutes) : t.clock(dep.time.slice(11, 16).replace(/^0/, ''))
  return `${when} ${dep.realtime ? REALTIME : SCHEDULED}`
}

function directionLines(directions: Direction[], t: Strings): string[] {
  return directions.flatMap((d) => [
    `→ ${clip(d.headsign)}`,
    d.departures.length === 0
      ? `   ${t.noDeparture}`
      : `   ${d.departures.slice(0, TIMES_SHOWN).map((dep) => departureTime(dep, t)).join('    ')}`,
  ])
}

/** Keeps the first lines, marking the cut with an ellipsis */
function fit(lines: string[], max = BODY_LINES): string {
  return (lines.length <= max ? lines : [...lines.slice(0, max - 1), '…']).join('\n')
}

function timesNote(warnings: Warning[], t: Strings): string {
  if (warnings.some((w) => w.code === 'realtime_unavailable')) return `${SCHEDULED} ${t.scheduledOnly}`
  if (warnings.some((w) => w.code === 'gtfs_stale')) return t.staleTimetable
  return `${REALTIME} ${t.realtime}   ${SCHEDULED} ${t.scheduled}`
}

function departures(r: DeparturesResponse, t: Strings): Answer {
  const first = r.stops[0]
  const lines =
    r.stops.length === 1
      ? directionLines(first?.directions ?? [], t)
      : r.stops.flatMap((s) => [clip(s.name), ...directionLines(s.directions, t)])
  return {
    pictogram: r.line.mode,
    title: r.line.label,
    subtitle: r.stops.length === 1 && first ? first.name : '',
    body: fit(lines),
    note: timesNote(r.warnings, t),
  }
}

function stopDepartures(r: StopDeparturesResponse, t: Strings): Answer {
  const lines = r.lines.flatMap((l) => [
    l.line.label,
    ...l.directions.map((d) => {
      const times = d.departures.slice(0, 2).map((dep) => departureTime(dep, t))
      return `  → ${clip(d.headsign, 22)}   ${times.join('   ') || t.noDeparture}`
    }),
  ])
  return {
    pictogram: r.lines[0]?.line.mode ?? 'bus',
    title: r.stop.name,
    subtitle: r.destination ? `→ ${r.destination.name}` : '',
    body: fit(lines),
    note: timesNote(r.warnings, t),
  }
}

function stops(r: StopsResponse): Answer {
  const lines = r.directions.flatMap((d) => [`→ ${clip(d.headsign)}`, `   ${clip(d.stops.join(', '), 44)}`])
  return { pictogram: r.line.mode, title: r.line.label, subtitle: '', body: fit(lines), note: '' }
}

/** "3 bikes · 29 docks", the one asked for first */
function availability(s: BikeStation, mode: BikeStationsResponse['mode'], t: Strings): string {
  if (s.status === 'out_of_service') return t.outOfService
  if (s.bikes === null || s.docks === null) return t.unknownStatus
  const pair = [t.bikes(s.bikes), t.docks(s.docks)]
  return (mode === 'return' ? pair.toReversed() : pair).join(' · ')
}

const GAUGE_CELLS = 16

/** "██████──────────" : the share of a station's capacity, in glyphs the glasses font has */
export function gauge(count: number, capacity: number, cells = GAUGE_CELLS): string {
  const filled = capacity > 0 ? Math.round((Math.min(count, capacity) / capacity) * cells) : 0
  const shown = count > 0 ? Math.max(1, filled) : 0
  return '█'.repeat(shown) + '─'.repeat(cells - shown)
}

/** Bikes and docks as two gauges, the one asked for first */
function gauges(s: BikeStation, mode: BikeStationsResponse['mode'], t: Strings): string {
  if (s.status === 'out_of_service' || s.bikes === null || s.docks === null) return ''
  const rows = [
    `${gauge(s.bikes, s.capacity)}   ${t.bikes(s.bikes)}`,
    `${gauge(s.docks, s.capacity)}   ${t.docks(s.docks)}`,
  ]
  return (mode === 'return' ? rows.toReversed() : rows).join('\n\n')
}

function bikeStations(r: BikeStationsResponse, t: Strings): Answer {
  const pictogram: Pictogram = r.mode === 'return' ? 'dock' : 'bike'
  const [only] = r.stations
  if (r.stations.length === 1 && only) {
    return {
      pictogram,
      title: `V'Lille · ${only.name}`,
      subtitle: availability(only, r.mode, t),
      body: gauges(only, r.mode, t),
      note: only.age_minutes === null ? '' : t.updatedAgo(only.age_minutes),
    }
  }
  const lines = r.stations.flatMap((s) => [clip(s.name), `   ${availability(s, r.mode, t)}`])
  return { pictogram, title: "V'Lille", subtitle: r.query, body: fit(lines), note: '' }
}

function distance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`
}

function nearby(r: NearbyResponse, t: Strings): Answer {
  const stopLines = r.stops.map(
    (s) => `${clip(s.name, 22)}  ${distance(s.distance_m)}  ${s.lines.map((l) => l.name).join(' ')}`,
  )
  const bikeLines = r.bike_stations.map(
    (s) => `V'Lille ${clip(s.name, 18)}  ${distance(s.distance_m ?? 0)}  ${availability(s, 'all', t)}`,
  )
  return {
    pictogram: r.mode === 'bike' ? 'bike' : r.mode === 'all' ? null : r.mode,
    title: t.nearby,
    subtitle: '',
    body: fit([...stopLines, ...bikeLines]),
    note: '',
  }
}

function error(r: ErrorResponse, t: Strings): Answer {
  const english = t.errors[r.code]
  return {
    pictogram: null,
    title: english ?? t.errorTitle,
    subtitle: '',
    body: fit(english ? [] : [r.message]),
    note: r.details.suggestions?.length ? clip(r.details.suggestions.join(', '), 44) : '',
  }
}

/** Glasses text for any core answer */
export function formatAnswer(response: ChtiResponse, t: Strings): Answer {
  switch (response.type) {
    case 'departures':
      return departures(response, t)
    case 'stop_departures':
      return stopDepartures(response, t)
    case 'stops':
      return stops(response)
    case 'bike_stations':
      return bikeStations(response, t)
    case 'nearby':
      return nearby(response, t)
    case 'error':
      return error(response, t)
  }
}
