// Nearby: the stops and V'Lille stations around the phone's position, one kind of transport at a
// time, the nearest kind first, within a kilometre; each stop comes with its next departures, line by line
import type { Line, NearbyResponse } from '../core/responses.ts'
import { NEARBY_REACH_M } from '../format.ts'

/** The core's words for the kinds of transport, in the order of the strings' nearbyModes */
export const NEARBY_MODES = ['bus', 'tram', 'metro', 'velo'] as const
export type NearbyMode = (typeof NEARBY_MODES)[number]

/** Stop lines whose departures are asked: more would not fit on the glasses anyway */
export const NEARBY_ENTRIES = 4

/** V'Lille stations asked around: the glasses keep those within a kilometre */
export const BIKE_STATIONS = 20

export interface Position {
  latitude: number
  longitude: number
}

const at = (position: Position) => [position.latitude.toFixed(5), position.longitude.toFixed(5)]

/** The nearest stop or station of one kind of transport, to know which kinds are around */
export function nearestArgs(mode: NearbyMode, position: Position): string[] {
  return ['--json', 'autour', mode, '-n', '1', ...at(position)]
}

/** The core command around [position] for one kind of transport; 5 decimals is about a metre */
export function nearbyArgs(mode: NearbyMode, position: Position): string[] {
  // V'Lille: enough stations to cover a kilometre around, where the bike may be left afterwards
  const count = mode === 'velo' ? ['-n', String(BIKE_STATIONS)] : []
  return ['--json', 'autour', mode, ...count, ...at(position)]
}

/**
 * The kinds of transport within a kilometre, the one with the nearest stop or station first;
 * [r] gathers the nearest of each kind
 */
export function nearbyOrder(r: NearbyResponse): NearbyMode[] {
  const nearest = (mode: NearbyMode): number => {
    const distances =
      mode === 'velo'
        ? r.bike_stations.map((s) => s.distance_m ?? Infinity)
        : r.stops.filter((s) => s.lines.some((l) => l.mode === mode)).map((s) => s.distance_m)
    return Math.min(Infinity, ...distances)
  }
  return NEARBY_MODES.map((mode, i) => ({ mode, i, d: nearest(mode) }))
    .filter((m) => m.d <= NEARBY_REACH_M)
    .toSorted((a, b) => a.d - b.d || a.i - b.i)
    .map((m) => m.mode)
}

/**
 * The next two departures of [line] at the stop named [stop]: asked by line, so that two stops of
 * the same name, each served by its own lines, both answer
 */
export function lineStopArgs(line: Line, stop: string): string[] {
  const words = stop.split(/\s+/).filter(Boolean)
  const which =
    line.mode === 'bus' ? ['bus', line.name] : line.mode === 'metro' ? ['metro', line.name.replace(/^M/i, '')] : ['tram']
  return ['--json', ...which, ...words, '-n', '2']
}
