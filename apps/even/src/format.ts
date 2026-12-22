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
  Line,
  NearbyResponse,
  NearbyStop,
  StopDeparturesResponse,
  StopsResponse,
  Warning,
} from './core/responses.ts'
import type { Pictogram } from './favorites.ts'
import { columns, type Column, type Row } from './columns.ts'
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
/** The body's width less its padding, and a little room: a line never wraps */
const BODY_WIDTH = 556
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

/** Times right-aligned in columns: the units and the ● ○ line up from one row to the next */
const time: Column = { align: 'right', gap: 20 }
const left: Column = { align: 'left', gap: 0 }

/**
 * The next departures' cells, empty ones after the last so that fewer times still take their
 * columns, or a single cell that says there is none
 */
const times = (d: Direction, shown: number, t: Strings) =>
  d.departures.length === 0
    ? [t.noDeparture]
    : Array.from({ length: shown }, (_, i) => (d.departures[i] ? departureTime(d.departures[i], t) : ''))

function directionLines(directions: Direction[], t: Strings): Row[] {
  return directions.flatMap((d) => [`→ ${clip(d.headsign)}`, ['  ', ...times(d, TIMES_SHOWN, t)]])
}

const timeColumns = (count: number): Column[] => [left, ...Array.from({ length: count }, () => time)]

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
    body: fit(columns(lines, timeColumns(TIMES_SHOWN), BODY_WIDTH)),
    note: timesNote(r.warnings, t),
  }
}

function stopDepartures(r: StopDeparturesResponse, t: Strings): Answer {
  const lines: Row[] = r.lines.flatMap((l) => [
    choiceLabel(l.line.label, t),
    ...l.directions.map((d) => [`  → ${d.headsign}`, ...times(d, 2, t)]),
  ])
  return {
    pictogram: r.lines[0]?.line.mode ?? 'bus',
    title: r.stop.name,
    subtitle: r.destination ? `→ ${r.destination.name}` : '',
    body: fit(columns(lines, timeColumns(2), BODY_WIDTH)),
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

/** "5 bikes" as "5" and "bikes" */
function split(text: string): string[] {
  const [, n = '', word = text] = /^(\d+) (.*)$/.exec(text) ?? []
  return [n, word]
}

/**
 * Bikes and docks as cells, the numbers apart from their words so that they right-align ("5",
 * "bikes", "12", "docks"), or one cell that says why there are none
 */
function countCells(s: BikeStation, mode: BikeMode, t: Strings): string[] {
  if (s.status === 'out_of_service') return [t.outOfService]
  if (s.bikes === null || s.docks === null) return [t.unknownStatus]
  if (mode === 'take') return split(t.bikes(s.bikes))
  if (mode === 'return') return split(t.docks(s.docks))
  return [...split(t.bikes(s.bikes)), ...split(t.docks(s.docks))]
}

const number: Column = { align: 'right', gap: 20 }
const unit: Column = { align: 'left', gap: 5 }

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
  const rows = r.stations.map((s) => [s.name, ...countCells(s, r.mode, t)])
  const spec = [left, number, unit, number, unit].slice(0, r.mode === 'all' ? 5 : 3)
  return { pictogram, title: "V'Lille", subtitle: r.query, body: fit(columns(rows, spec, BODY_WIDTH)), note: '' }
}

/** What Nearby shows: stops and stations within a short walk, nothing farther */
export const NEARBY_REACH_M = 1000

function distance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`
}

/** Whether [headsign] is [stop] itself: a ride that ends there, of no use to who waits there */
const endsAt = (headsign: string, stop: string): boolean => plain(headsign).endsWith(plain(stop))
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** The stops and stations around, every kind at once: one line each */
function formatNearby(r: NearbyResponse, t: Strings): Answer {
  const stopLines = r.stops.map(
    (s) => `${clip(s.name, 22)}  ${distance(s.distance_m)}  ${s.lines.map((l) => l.name).join(' ')}`,
  )
  const bikeLines = r.bike_stations.map(
    (s) => `V'Lille ${clip(s.name, 18)}  ${distance(s.distance_m ?? 0)}  ${availability(s, 'all', t)}`,
  )
  const body = fit([...stopLines, ...bikeLines])
  return { pictogram: null, title: t.nearby, subtitle: '', body: body || t.nothingNear, note: '' }
}

/** Where a page of Nearby starts: a station or a line at a stop, and its first direction to show */
export interface NearbyStart {
  entry: number
  direction: number
}

export interface NearbyPage {
  body: string
  /** The entries shown, from 1, out of how many: "3-4/12"; empty when they all fit on one page */
  range: string
  /** Where the following page starts, null after the last one */
  next: NearbyStart | null
}

/**
 * One page of the stops or stations of one kind within a kilometre, from [start]: every one of them
 * is on a page, as many pages as it takes, a bus line at its nearest stop only. A stop comes with each of its lines of that kind and the
 * next departures of every direction; [departuresOf] is only asked for the lines the page may hold,
 * reading a timetable being slow. A block is never cut between two pages, unless it is longer than
 * a page by itself: it then goes on over the next ones, under its header.
 */
export async function nearbyPage(
  r: NearbyResponse,
  start: NearbyStart,
  departuresOf: (stop: NearbyStop, line: Line) => Promise<Direction[]>,
  t: Strings,
  max = BODY_LINES,
): Promise<NearbyPage> {
  const page = (rows: Row[], spec: Column[], shown: number, total: number, next: NearbyStart | null): NearbyPage => {
    const from = start.entry + 1
    const to = start.entry + shown
    const range = next === null && start.entry === 0 && start.direction === 0 ? '' : `${from === to ? from : `${from}-${to}`}/${total}`
    return { body: columns(rows, spec, BODY_WIDTH).join('\n') || t.nothingNear, range, next }
  }

  if (r.mode === 'bike') {
    // Where to take a bike, and where to leave it after: one station a line
    const near = r.bike_stations.filter((s) => (s.distance_m ?? 0) <= NEARBY_REACH_M)
    const shown = near.slice(start.entry, start.entry + max)
    const rows = shown.map((s) => [s.name, distance(s.distance_m ?? 0), ...countCells(s, 'all', t)])
    const end = start.entry + shown.length
    const next = end < near.length ? { entry: end, direction: 0 } : null
    return page(rows, [left, { align: 'right', gap: 14 }, number, unit, number, unit], shown.length, near.length, next)
  }

  const entries = r.stops
    .filter((stop) => stop.distance_m <= NEARBY_REACH_M)
    .flatMap((stop) => stop.lines.filter((l) => l.mode === r.mode).map((line) => ({ stop, line })))
    // A bus line stops every few hundred metres: at its nearest stop only, the stops coming nearest
    // first, or the other kinds would be dozens of pages away
    .filter(({ line }, i, all) => r.mode !== 'bus' || all.findIndex((e) => e.line.id === line.id) === i)
  const rows: Row[] = []
  let { entry, direction } = start
  let shown = 0
  while (entry < entries.length) {
    // A blank line between two blocks; a header needs a direction under it
    const room = max - rows.length - (shown > 0 ? 1 : 0)
    if (room < 2) break
    const { stop, line } = entries[entry]!
    const directions = (await departuresOf(stop, line)).filter((d) => !endsAt(d.headsign, stop.name)).slice(direction)
    if (shown > 0 && directions.length + 1 > room) break
    if (shown > 0) rows.push('')
    const fitting = directions.slice(0, room - 1)
    rows.push(`${clip(stop.name, 24)} · ${choiceLabel(line.label, t)} · ${distance(stop.distance_m)}`)
    rows.push(...fitting.map((d): Row => [`   → ${d.headsign}`, ...times(d, 2, t)]))
    // Night lines by day: said, rather than a header with nothing under it
    if (directions.length === 0) rows.push(`   ${t.noDeparture}`)
    shown++
    if (fitting.length < directions.length) {
      direction += fitting.length
      break
    }
    entry++
    direction = 0
  }
  return page(rows, timeColumns(2), shown, entries.length, entry < entries.length ? { entry, direction } : null)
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

const recapDirection = (label: string, stop: string, d: Direction, t: Strings): Row => [
  `${label} ${clip(stop, 12)} → ${d.headsign}`,
  ...times(d, 2, t),
]

/**
 * One line a direction (or a station) for one search of a favorite, to see all of them at a glance:
 * the line, the stop, where it goes and the next two departures
 */
export function recapLines(response: ChtiResponse, command: string, t: Strings): Row[] {
  switch (response.type) {
    case 'departures':
      return response.stops.flatMap((s) => s.directions.map((d) => recapDirection(choiceLabel(response.line.label, t), s.name, d, t)))
    case 'stop_departures':
      return response.lines.flatMap((l) => l.directions.map((d) => recapDirection(choiceLabel(l.line.label, t), response.stop.name, d, t)))
    case 'bike_stations':
      return response.stations.map((s) => [`V'Lille ${s.name}`, availability(s, response.mode, t)])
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
 * unless it is longer than a page by itself, then it starts a page and goes on over the next ones.
 * The times of a page line up in columns.
 */
export function recapPages(groups: Row[][], max = BODY_LINES): string[] {
  const pages: Row[][] = []
  let page: Row[] = []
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
  return pages.map((p) => columns(p, timeColumns(2), BODY_WIDTH).join('\n'))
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
      return formatNearby(response, t)
    case 'error':
      return error(response, t)
  }
}
