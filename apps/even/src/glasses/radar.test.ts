import { describe, expect, it } from 'vitest'
import { textWidth } from '../columns.ts'
import { modesByDistance, offset, pickPlaces, pixel, radarList, radarReach, shortCounts, type RadarPlace } from './radar.ts'
import { listTop, RADAR_HALF } from './radar-draw.ts'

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
  modes: [kind],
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
  it('names the places, a line each, the distances right-aligned, without bikes and docks', () => {
    const list = radarList([place('Rihour', 'velo', 120, { bikes: 5, docks: 7 }), place('République Beaux-Arts Lille Centre', 'metro', 300)]).split('\n')
    expect(list[0]).toMatch(/^Rihour +120 m$/)
    expect(list[1]).toMatch(/^République.*… +300 m$/)
    // The lines end together: the distances' right edge
    expect(Math.abs(textWidth(list[0]!) - textWidth(list[1]!))).toBeLessThanOrEqual(5)
    expect(textWidth(list[1]!)).toBeLessThanOrEqual(272)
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

describe('modesByDistance', () => {
  it('orders the kinds within a kilometre by their nearest place', () => {
    const places = [place('a', 'bus', 300), place('b', 'velo', 120), place('c', 'metro', 900, { modes: ['metro', 'tram'] }), place('d', 'bus', 80), place('e', 'tram', 1500)]
    expect(modesByDistance(places)).toEqual(['bus', 'velo', 'tram', 'metro'])
  })
})

describe('listTop', () => {
  it('puts the middle of the list level with the centre, however long it is', () => {
    for (const count of [1, 2, 3, 4, 5, 6]) {
      expect(Math.abs(listTop(count) + (count * 27) / 2 - RADAR_HALF)).toBeLessThanOrEqual(0.5)
    }
  })
})
