import { describe, expect, it } from 'vitest'
import { strings } from '../i18n.ts'
import { lineStopArgs, nearbyArgs, nearbyOrder } from './nearby.ts'
import type { Line, NearbyResponse } from '../core/responses.ts'
import { endsQuestion, LIST_MAX, listLabel, pageSize, searchEntries, stepTitle } from './search.ts'

const t = strings.fr
const lines = (n: number) => ({
  step: 'Quelle ligne ?',
  items: Array.from({ length: n }, (_, i) => ({ label: `Bus ${i + 1}`, text: `bus ${i + 1} ` })),
})

describe('searchEntries', () => {
  it('lists the proposals, after « show departures » when the search can run', () => {
    expect(searchEntries(lines(2), false, 0, t).map((e) => e.label)).toEqual(['Bus 1', 'Bus 2'])
    const runnable = searchEntries(lines(2), true, 0, t)
    expect(runnable[0]).toEqual({ label: t.showDepartures, action: { kind: 'run' } })
    expect(runnable[1]).toEqual({ label: 'Bus 1', action: { kind: 'choose', text: 'bus 1 ' } })
  })

  it('turns long lists in pages that fit a glasses list', () => {
    const size = pageSize(false)
    const first = searchEntries(lines(40), false, 0, t)
    expect(first).toHaveLength(size + 1)
    expect(first.at(-1)).toEqual({ label: t.more, action: { kind: 'page', page: 1 } })
    const second = searchEntries(lines(40), false, 1, t)
    expect(second[0]).toEqual({ label: t.previous, action: { kind: 'page', page: 0 } })
    expect(second[1].label).toBe(`Bus ${size + 1}`)
    const last = searchEntries(lines(40), true, 9, t)
    expect(last.at(-1)?.label).toBe('Bus 40')
    for (const page of [0, 1, 2]) expect(searchEntries(lines(40), true, page, t).length).toBeLessThanOrEqual(LIST_MAX)
  })

  it('offers to go back from a dead end', () => {
    expect(searchEntries({ step: 'Ligne inconnue : 99', items: [] }, false, 0, t)).toEqual([
      { label: t.back, action: { kind: 'back' } },
    ])
  })
})

describe('list labels', () => {
  it('drop the emoji the glasses cannot show, and keep the arrows', () => {
    expect(listLabel('🚌 Bus')).toBe('Bus')
    expect(listLabel('🅿️ pour déposer')).toBe('pour déposer')
    expect(listLabel('→ Lille Flandres')).toBe('→ Lille Flandres')
  })

  it('fit the 63 bytes of a list item', () => {
    const label = listLabel(`→ ${'Gare Lille Flandres '.repeat(5)}`)
    expect(new TextEncoder().encode(label).length).toBeLessThanOrEqual(63)
    expect(label.endsWith('…')).toBe(true)
  })
})

describe('search steps', () => {
  it('runs a chosen proposal that ends the question', () => {
    expect(endsQuestion('bus 10 marais vers Lille Flandres')).toBe(true)
    expect(endsQuestion('bus 10 ')).toBe(false)
  })

  it('says « vous » in French and translates the steps in English', () => {
    expect(stepTitle('Que cherches-tu ?', strings.fr)).toBe('Que cherchez-vous ?')
    expect(stepTitle('Quel arrêt ?', strings.fr)).toBe('Quel arrêt ?')
    expect(stepTitle('Quel arrêt ?', strings.en)).toBe('Which stop?')
  })
})

const line = (mode: Line['mode'], name: string): Line => ({ id: name, name, mode, label: name })

describe('nearbyArgs', () => {
  it('asks the core around the position, one mode at a time', () => {
    const here = { latitude: 50.636612, longitude: 3.063014 }
    expect(nearbyArgs('bus', here)).toEqual(['--json', 'autour', 'bus', '-n', '100', '50.63661', '3.06301'])
    expect(nearbyArgs('velo', here)).toEqual(['--json', 'autour', 'velo', '-n', '100', '50.63661', '3.06301'])
  })

  it('asks the departures of a line at a stop, so that stops of the same name all answer', () => {
    expect(lineStopArgs(line('bus', '18'), 'Anatole France Métro')).toEqual([
      '--json', 'bus', '18', 'Anatole', 'France', 'Métro', '-n', '2',
    ])
    expect(lineStopArgs(line('metro', 'M1'), 'Rihour')).toEqual(['--json', 'metro', '1', 'Rihour', '-n', '2'])
    expect(lineStopArgs(line('tram', 'TRAM'), 'Gare Lille Flandres')).toEqual([
      '--json', 'tram', 'Gare', 'Lille', 'Flandres', '-n', '2',
    ])
  })
})

const stop = (distance_m: number, mode: Line['mode']) => ({ id: `${distance_m}`, name: 's', distance_m, lines: [line(mode, mode)] })

describe('nearbyOrder', () => {
  it('keeps the kinds of transport within a kilometre, the one with the nearest stop or station first', () => {
    const station = { id: 'v', name: 'v', capacity: 10, status: 'ok' as const, bikes: 1, docks: 9, age_minutes: 1, distance_m: 150 }
    const r: NearbyResponse = {
      type: 'nearby',
      mode: 'all',
      stops: [stop(80, 'bus'), stop(300, 'metro'), stop(4000, 'tram')],
      bike_stations: [station],
      warnings: [],
    }
    expect(nearbyOrder(r)).toEqual(['bus', 'velo', 'metro'])
  })
})
