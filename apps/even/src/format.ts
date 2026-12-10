// Turns a core answer into short glasses text: no emoji (the glasses font has none), a few
// lines that fit 576 × 288 at the fixed 27 px line height, the time left before the clock time.
import type {
  BikeMode,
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
import { choiceLabel, type Strings } from './i18n.ts'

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

export function timesNote(warnings: Warning[], t: Strings): string {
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
    title: choiceLabel(r.line.label, t),
    subtitle: r.stops.length === 1 && first ? first.name : '',
    body: fit(lines),
    note: timesNote(r.warnings, t),
  }
}

function stopDepartures(r: StopDeparturesResponse, t: Strings): Answer {
  const lines = r.lines.flatMap((l) => [
    choiceLabel(l.line.label, t),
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

function stops(r: StopsResponse, t: Strings): Answer {
  const lines = r.directions.flatMap((d) => [`→ ${clip(d.headsign)}`, `   ${clip(d.stops.join(', '), 44)}`])
  return { pictogram: r.line.mode, title: choiceLabel(r.line.label, t), subtitle: '', body: fit(lines), note: '' }
}

/**
 * What the search asked for: the bikes to take one, the docks to leave one, both otherwise,
 * bikes first ("3 bikes · 29 docks")
 */
function availability(s: BikeStation, mode: BikeMode, t: Strings): string {
  if (s.status === 'out_of_service') return t.outOfService
  if (s.bikes === null || s.docks === null) return t.unknownStatus
  if (mode === 'take') return t.bikes(s.bikes)
  if (mode === 'return') return t.docks(s.docks)
  return `${t.bikes(s.bikes)} · ${t.docks(s.docks)}`
}

/** Bikes and docks, one per line */
function counts(s: BikeStation, mode: BikeMode, t: Strings): string {
  return availability(s, mode, t).split(' · ').join('\n')
}

function bikeStations(r: BikeStationsResponse, t: Strings): Answer {
  const pictogram: Pictogram = r.mode === 'return' ? 'dock' : 'bike'
  const [only] = r.stations
  if (r.stations.length === 1 && only) {
    return {
      pictogram,
      title: `V'Lille · ${only.name}`,
      subtitle: '',
      body: counts(only, r.mode, t),
      note: only.age_minutes === null ? '' : t.updatedAgo(only.age_minutes),
    }
  }
  const lines = r.stations.flatMap((s) => [clip(s.name), `   ${availability(s, r.mode, t)}`])
  return { pictogram, title: "V'Lille", subtitle: r.query, body: fit(lines), note: '' }
}

/** What Nearby shows: stops and stations within a short walk, nothing farther */
export const NEARBY_REACH_M = 1000

function distance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`
}

/** Whole blocks, a blank line between them, as many as the body holds */
function blocks(entries: string[][], max = BODY_LINES): string {
  const lines: string[] = []
  for (const entry of entries) {
    const next = lines.length === 0 ? entry : ['', ...entry]
    if (lines.length + next.length > max) break
    lines.push(...next)
  }
  return lines.length === 0 && entries[0] ? fit(entries[0], max) : lines.join('\n')
}

/**
 * The stops and stations around: one kind of transport shows each stop with each of its lines of
 * that kind and the next departures of every direction ([departuresOf] gives them); every kind at
 * once keeps one line a stop.
 */
export function formatNearby(
  r: NearbyResponse,
  departuresOf: (stopId: string, lineId: string) => Direction[] | undefined,
  t: Strings,
): Answer {
  const pictogram = r.mode === 'bike' ? 'bike' : r.mode === 'all' ? null : r.mode
  let body: string
  if (r.mode === 'all') {
    const stopLines = r.stops.map(
      (s) => `${clip(s.name, 22)}  ${distance(s.distance_m)}  ${s.lines.map((l) => l.name).join(' ')}`,
    )
    const bikeLines = r.bike_stations.map(
      (s) => `V'Lille ${clip(s.name, 18)}  ${distance(s.distance_m ?? 0)}  ${availability(s, 'all', t)}`,
    )
    body = fit([...stopLines, ...bikeLines])
  } else if (r.mode === 'bike') {
    // Where to take a bike, and where to leave it after: every station within walking reach, one a line
    const near = r.bike_stations.filter((s) => (s.distance_m ?? 0) <= NEARBY_REACH_M)
    body = fit(
      near.map(
        (s) => `${clip(s.name, 18)}  ${distance(s.distance_m ?? 0)}   ${availability(s, 'all', t)}`,
      ),
    )
  } else {
    const mode = r.mode
    body = blocks(
      r.stops.filter((stop) => stop.distance_m <= NEARBY_REACH_M).flatMap((stop) => {
        const lines = stop.lines.filter((l) => l.mode === mode)
        return lines.map((line) => {
          const directions = departuresOf(stop.id, line.id) ?? []
          const header = `${clip(stop.name, 24)} · ${choiceLabel(line.label, t)}   ${distance(stop.distance_m)}`
          return [
            header,
            ...directions.map((d) => {
              const times = d.departures.slice(0, 2).map((dep) => departureTime(dep, t))
              return `   → ${clip(d.headsign, 18)}   ${times.join('   ') || t.noDeparture}`
            }),
          ]
        })
      }),
    )
  }
  return { pictogram, title: t.nearby, subtitle: '', body: body || t.nothingNear, note: '' }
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

// Favorite recap -----------------------------------------------------------------------------

const recapTimes = (next: Direction['departures'], t: Strings) =>
  next.slice(0, 2).map((dep) => departureTime(dep, t)).join('   ') || t.noDeparture

const recapDirection = (label: string, stop: string, d: Direction, t: Strings) =>
  `${label} ${clip(stop, 12)} → ${clip(d.headsign, 12)}   ${recapTimes(d.departures, t)}`

/**
 * One line a direction (or a station) for one search of a favorite, to see all of them at a glance:
 * the line, the stop, where it goes and the next two departures
 */
export function recapLines(response: ChtiResponse, command: string, t: Strings): string[] {
  switch (response.type) {
    case 'departures':
      return response.stops.flatMap((s) => s.directions.map((d) => recapDirection(choiceLabel(response.line.label, t), s.name, d, t)))
    case 'stop_departures':
      return response.lines.flatMap((l) => l.directions.map((d) => recapDirection(choiceLabel(l.line.label, t), response.stop.name, d, t)))
    case 'bike_stations':
      return response.stations.map((s) => `V'Lille ${clip(s.name, 18)}   ${availability(s, response.mode, t)}`)
    case 'stops':
      return [`${choiceLabel(response.line.label, t)}   ${t.noDeparture}`]
    case 'nearby':
      return []
    case 'error':
      return [`${clip(command, 20)}   ${clip(t.errors[response.code] ?? response.message, 26)}`]
  }
}

/**
 * The searches' lines in pages of the body's height: a search is never cut between two pages,
 * unless it is longer than a page by itself, then it starts a page and goes on over the next ones
 */
export function recapPages(groups: string[][], max = BODY_LINES): string[] {
  const pages: string[][] = []
  let page: string[] = []
  for (const group of groups) {
    if (page.length > 0 && page.length + Math.min(group.length, max) > max) {
      pages.push(page)
      page = []
    }
    for (const line of group) {
      if (page.length === max) {
        pages.push(page)
        page = []
      }
      page.push(line)
    }
  }
  if (page.length > 0 || pages.length === 0) pages.push(page)
  return pages.map((p) => p.join('\n'))
}

/** Glasses text for any core answer */
export function formatAnswer(response: ChtiResponse, t: Strings): Answer {
  switch (response.type) {
    case 'departures':
      return departures(response, t)
    case 'stop_departures':
      return stopDepartures(response, t)
    case 'stops':
      return stops(response, t)
    case 'bike_stations':
      return bikeStations(response, t)
    case 'nearby':
      return formatNearby(response, () => undefined, t)
    case 'error':
      return error(response, t)
  }
}
