// The Radar, Nearby's first page: the stops and V'Lille stations around, drawn where they are,
// north up, with rings at 250 and 500 m; beside it, the same places in words
import { NEARBY_REACH_M } from '../format.ts'
import type { Position } from './nearby.ts'

export type PlaceKind = 'bus' | 'tram' | 'metro' | 'velo'

/** A stop or a V'Lille station, where it is; bikes and docks only for a station */
export interface RadarPlace {
  id: string
  name: string
  kind: PlaceKind
  latitude: number
  longitude: number
  distance: number
  bikes: number | null
  docks: number | null
}

/** Places named beside the drawing and drawn on it */
export const RADAR_MAX = 6

/** The rings drawn, in metres; the last is the edge of the drawing */
export const RADAR_RINGS = [250, 500]

/** The six nearest places within a kilometre, nearest first; the drawing shows those within its edge */
export function pickPlaces(places: RadarPlace[], max = RADAR_MAX): RadarPlace[] {
  return places
    .filter((p) => p.distance <= NEARBY_REACH_M)
    .toSorted((a, b) => a.distance - b.distance)
    .slice(0, max)
}

/** Metres east and north of [from]: flat at this scale, a kilometre around */
export function offset(from: Position, to: Position): { east: number; north: number } {
  const north = (to.latitude - from.latitude) * 111_195
  const east = (to.longitude - from.longitude) * 111_195 * Math.cos((from.latitude * Math.PI) / 180)
  return { east, north }
}

/** The smallest ring around every place: the drawing's edge, so that close places spread out */
export function radarReach(places: RadarPlace[]): number {
  const farthest = Math.max(0, ...places.map((p) => p.distance))
  return RADAR_RINGS.find((ring) => ring >= farthest) ?? RADAR_RINGS.at(-1)!
}

/** Pixel of an offset in a square drawing of [size], [reach] metres at its edge less [margin] */
export function pixel(
  o: { east: number; north: number },
  size: number,
  margin: number,
  reach = NEARBY_REACH_M,
): { x: number; y: number } {
  const radius = size / 2 - margin
  return { x: size / 2 + (o.east / reach) * radius, y: size / 2 - (o.north / reach) * radius }
}

/** Bikes and docks of a station, short enough to sit beside its pictogram */
const count = (v: number | null) => (v === null ? '?' : String(v))

export function shortCounts(p: RadarPlace): string {
  return `${count(p.bikes)}|${count(p.docks)}`
}

/** Short enough that a line never wraps and leaves its pictogram */
const shortName = (name: string, max = 16) => (name.length > max ? `${name.slice(0, max - 1)}…` : name)

/** The places named, a line each beside its pictogram: name and distance */
export function radarList(places: RadarPlace[]): string {
  return places
    .slice(0, RADAR_MAX)
    .map((p) => `${shortName(p.name)} · ${p.distance} m`)
    .join('\n')
}
