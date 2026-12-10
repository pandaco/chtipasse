import { describe, expect, it } from 'vitest'
import { offset, pickPlaces, pixel, radarList, radarReach, shortCounts, type RadarPlace } from './radar.ts'

const center = { latitude: 50.6366, longitude: 3.0699 }

const place = (id: string, kind: RadarPlace['kind'], distance: number, extra: Partial<RadarPlace> = {}): RadarPlace => ({
  id,
  name: id,
  kind,
  latitude: center.latitude,
  longitude: center.longitude,
  distance,
  bikes: null,
  docks: null,
  ...extra,
})

describe('pickPlaces', () => {
  it('keeps the six nearest within a kilometre, nearest first', () => {
    const buses = Array.from({ length: 10 }, (_, i) => place(`bus${9 - i}`, 'bus', 140 - i * 10))
    const picked = pickPlaces([...buses, place('metro', 'metro', 900), place('far', 'tram', 1500)])
    expect(picked.map((p) => p.id)).toEqual(['bus0', 'bus1', 'bus2', 'bus3', 'bus4', 'bus5'])
  })
})

describe('offset and pixel', () => {
  it('puts north up and east right', () => {
    const north = offset(center, { latitude: center.latitude + 0.0045, longitude: center.longitude })
    expect(north.north).toBeCloseTo(500, -1)
    expect(Math.abs(north.east)).toBeLessThan(1)
    expect(pixel({ east: 0, north: 500 }, 288, 14)).toEqual({ x: 144, y: 79 })
    const east = pixel({ east: 1000, north: 0 }, 288, 14)
    expect(east).toEqual({ x: 274, y: 144 })
  })
})

describe('radarList', () => {
  it('names the places, a line each, without bikes and docks', () => {
    const list = radarList([place('Rihour', 'velo', 120, { bikes: 5, docks: 7 }), place('République Beaux-Arts Lille', 'metro', 300)])
    expect(list).toBe('Rihour · 120 m\nRépublique Beau… · 300 m')
  })
})

describe('shortCounts', () => {
  it('shows unknown counts as question marks', () => {
    expect(shortCounts(place('x', 'velo', 1))).toBe('?|?')
  })
})

describe('radarReach', () => {
  it('fits the drawing to the farthest place', () => {
    expect(radarReach([place('a', 'bus', 140)])).toBe(250)
    expect(radarReach([place('a', 'bus', 140), place('b', 'velo', 420)])).toBe(500)
    expect(radarReach([place('a', 'bus', 900)])).toBe(500)
  })
})
