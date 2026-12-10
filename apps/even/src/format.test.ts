// The answers come from the executable contract (libs/contract/expected), so the glasses text is
// checked against what the core really prints.
import { describe, expect, it } from 'vitest'
import arret from '../../../libs/contract/expected/json-arret.txt?raw'
import arretSansDirect from '../../../libs/contract/expected/json-arret-sans-direct.txt?raw'
import autour from '../../../libs/contract/expected/json-autour.txt?raw'
import busSansTempsReel from '../../../libs/contract/expected/json-bus-sans-temps-reel.txt?raw'
import erreurArret from '../../../libs/contract/expected/json-erreur-arret.txt?raw'
import listeArrets from '../../../libs/contract/expected/json-liste-arrets.txt?raw'
import tram from '../../../libs/contract/expected/json-tram-temps-reel.txt?raw'
import veloHorsService from '../../../libs/contract/expected/json-velo-hors-service.txt?raw'
import veloPlusieurs from '../../../libs/contract/expected/json-velo-plusieurs.txt?raw'
import veloPrendre from '../../../libs/contract/expected/json-velo-prendre.txt?raw'
import { parseResponse, type BikeStationsResponse, type Direction, type NearbyResponse, type StopDeparturesResponse } from './core/responses.ts'
import { textWidth } from './columns.ts'
import { BODY_LINES, clip, departureTime, formatAnswer, formatNearby, recapLines, recapPages } from './format.ts'
import { strings } from './i18n.ts'

/** Where [token] starts on each line, in pixels of the glasses font */
const startsOf = (lines: string[], token: RegExp) => lines.map((l) => textWidth(l.slice(0, l.search(token))))
/** Within a space (5 px) of each other: as close as the font's spaces allow */
const aligned = (xs: number[]) => Math.max(...xs) - Math.min(...xs) <= 5

const fr = strings.fr
const en = strings.en
/** Expected files end with the exit code line, which is not part of the JSON */
const answer = (expected: string) => parseResponse(expected.replace(/\[exit \d+\]\s*$/, ''))

const dep = (minutes: number, realtime = true) => ({ time: '2026-10-10T13:35:00+02:00', minutes, realtime })
const bus = (id: string) => ({ id, name: id, label: `Bus ${id}`, mode: 'bus' as const })
const to = (headsign: string): Direction => ({ headsign, departures: [dep(4), dep(19)] })

describe('departureTime', () => {
  it('shows the time left within the hour, with the realtime mark', () => {
    expect(departureTime(dep(4), fr)).toBe('4 min ●')
    expect(departureTime(dep(13, false), en)).toBe('13 min ○')
  })

  it('shows the clock time from an hour away', () => {
    expect(departureTime(dep(60), fr)).toBe('13 h 35 ●')
    expect(departureTime(dep(75, false), en)).toBe('13:35 ○')
    expect(departureTime({ time: '2026-10-11T07:52:00+02:00', minutes: 600, realtime: false }, fr)).toBe('7 h 52 ○')
  })

  it('says the vehicle is there under a minute', () => {
    expect(departureTime(dep(0), fr)).toBe('à quai ●')
    expect(departureTime(dep(0), en)).toBe('now ●')
  })
})

describe('formatAnswer', () => {
  it('lays out a line at one stop, one direction per two lines', () => {
    const a = formatAnswer(answer(tram), fr)
    expect(a).toMatchObject({ pictogram: 'tram', title: 'Tram', subtitle: 'Croise Laroche' })
    expect(a.body.split('\n')).toEqual(['→ Roubaix Eurotéléport', '      1 min ●    13 min ●'])
    expect(a.note).toBe('● temps réel   ○ prévu')
  })

  it('warns when only scheduled times are known', () => {
    const a = formatAnswer(answer(busSansTempsReel), en)
    expect(a.pictogram).toBe('bus')
    expect(a.note).toBe('○ scheduled times only')
  })

  it('lists every line at a stop, the destination as subtitle', () => {
    const withDestination = formatAnswer(answer(arretSansDirect), fr)
    expect(withDestination.subtitle).toMatch(/^→ /)
    const a = formatAnswer(answer(arret), fr)
    expect(a.title).toBe('Victoire')
    expect(a.body.split('\n').slice(0, 2)).toEqual(['Tram', expect.stringMatching(/^ {2}→ .+ {3}.+ [●○]/)])
  })

  it('never goes past the body height', () => {
    for (const expected of [arret, arretSansDirect, autour, listeArrets, veloPlusieurs]) {
      const lines = formatAnswer(answer(expected), fr).body.split('\n')
      expect(lines.length).toBeLessThanOrEqual(BODY_LINES)
    }
  })

  it('shows only the bikes of a station when the search takes one', () => {
    const a = formatAnswer(answer(veloPrendre), fr)
    expect(a).toMatchObject({ pictogram: 'bike', title: "V'Lille · Rihour" })
    expect(a.body).toMatch(/^\d+ vélos?$/)
    expect(a.note).toMatch(/^il y a \d+ min$/)
  })

  it('says a station is out of service', () => {
    expect(formatAnswer(answer(veloHorsService), en)).toMatchObject({ body: 'out of service' })
  })

  it('lists several stations under the search', () => {
    const a = formatAnswer(answer(veloPlusieurs), en)
    expect(a.title).toBe("V'Lille")
    const lines = a.body.split('\n')
    for (const line of lines) expect(line).toMatch(/\d+ +bikes? +\d+ +docks?$/)
    // The words line up, so the numbers before them do
    expect(aligned(startsOf(lines, /bikes?/))).toBe(true)
    expect(aligned(startsOf(lines, /docks?/))).toBe(true)
  })

  it('lists nearby stops with their distance and lines', () => {
    const a = formatAnswer(answer(autour), fr)
    expect(a.title).toBe('À proximité')
    expect(a.body.split('\n')[0]).toMatch(/\d+ m {2}\S/)
  })

  it('shows each nearby stop of a mode with its line and next departures, a blank line between', () => {
    const all = answer(autour) as NearbyResponse
    const flandres = all.stops[1]!
    const tramOnly: NearbyResponse = { ...all, mode: 'tram', stops: [flandres, { ...flandres, id: 'other' }] }
    const victoire = (answer(arret) as StopDeparturesResponse).lines[0]!.directions
    const a = formatNearby(tramOnly, (stopId, lineId) => (stopId === flandres.id && lineId === '71' ? victoire : undefined), fr)
    const lines = a.body.split('\n')
    expect(a.pictogram).toBe('tram')
    expect(lines[0]).toMatch(/^Gare Lille Flandres · Tram · \d+ m$/)
    expect(lines[1]).toMatch(/^ {3}→ .+ {3}.+ [●○]/)
    expect(lines).toContain('')
    expect(lines.at(-1)).toMatch(/^Gare Lille Flandres · Tram/)
    expect(lines.length).toBeLessThanOrEqual(BODY_LINES)
  })

  it('keeps every line of a stop when they do not all fit whole, and leaves out rides ending there', () => {
    const all = answer(autour) as NearbyResponse
    const anatole = { id: '7539', name: 'Anatole France', distance_m: 0, lines: [bus('10'), bus('18')] }
    const byLine: Record<string, Direction[]> = {
      '10': [to('Lille Gare Lille Flandres'), to('Lomme Lomme Hegel'), to('Lille Chu - Centre O. Lambret')],
      '18': [to("Villeneuve D Ascq V. D'Ascq Hotel De Ville"), to('Lomme Anatole France')],
    }
    const lines = formatNearby({ ...all, mode: 'bus', stops: [anatole] }, (_, line) => byLine[line], fr).body.split('\n')
    expect(lines.length).toBeLessThanOrEqual(BODY_LINES)
    expect(lines[0]).toMatch(/^Anatole France · Bus 10 · 0 m$/)
    expect(lines.find((l) => l.startsWith('Anatole France · Bus 18'))).toBeDefined()
    expect(lines.some((l) => l.includes('Villeneuve'))).toBe(true)
    expect(lines.some((l) => l.includes('Lomme Anatole France'))).toBe(false)
  })

  it('shows the V-Lille stations within a kilometre only, one a line with bikes and docks', () => {
    const all = answer(autour) as NearbyResponse
    const [near] = all.bike_stations
    const far = { ...near!, name: 'Loin', distance_m: 1500 }
    const lines = formatNearby({ ...all, mode: 'bike', stops: [], bike_stations: [near!, far] }, () => undefined, fr).body.split('\n')
    expect(lines).toEqual([expect.stringMatching(/^Rihour +\d+ m +\d+ +vélos? +\d+ +places?$/)])
    const alone = formatNearby({ ...all, mode: 'bike', stops: [], bike_stations: [far] }, () => undefined, fr).body
    expect(alone).toBe('Rien à moins d’1 km')
  })

  it('shows the core message in French, a short line from the code in English', () => {
    const r = answer(erreurArret)
    expect(formatAnswer(r, fr)).toMatchObject({ title: 'Oups', body: expect.stringContaining('zzz') })
    expect(formatAnswer(r, en)).toMatchObject({ title: 'Unknown stop', body: '' })
  })

  it('keeps unreadable output as an error', () => {
    expect(formatAnswer(parseResponse('boom'), fr)).toMatchObject({ pictogram: null, body: 'boom' })
  })
})

describe('clip', () => {
  it('cuts long names with an ellipsis', () => {
    expect(clip('Lille Chu - Centre Oscar Lambret', 12)).toBe('Lille Chu -…')
    expect(clip('Rihour', 12)).toBe('Rihour')
  })
})

const group = (n: number, name: string) => Array.from({ length: n }, (_, i) => `${name}${i}`)

describe('favorite recap', () => {
  it('gives one line a direction: line, stop, where it goes, the next two departures', () => {
    const lines = recapLines(answer(tram), 'tram croise laroche', fr)
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) expect(line).toEqual(['Tram Croise Laro… → Roubaix Eurotéléport', expect.stringMatching(/ [●○]$/), expect.stringMatching(/ [●○]$/)])
  })

  it('gives one line a V-Lille station, and a short line for an error', () => {
    expect(recapLines(answer(veloPrendre), 'velo rihour --prendre', fr)).toEqual([["V'Lille Rihour", expect.stringMatching(/^\d+ vélos?$/)]])
    expect(recapLines(answer(erreurArret), 'bus 10 zzz', en)).toEqual(['bus 10 zzz   Unknown stop'])
  })

  it('gives the bikes to take one, the docks to leave one, both bikes first otherwise', () => {
    const take = answer(veloPrendre) as BikeStationsResponse
    const line = (mode: BikeStationsResponse['mode']) => recapLines({ ...take, mode }, 'velo rihour', fr)[0]?.[1]
    expect(line('take')).toMatch(/^\d+ vélos?$/)
    expect(line('return')).toMatch(/^\d+ places?$/)
    expect(line('all')).toMatch(/^\d+ vélos? · \d+ places?$/)
  })

  it('lines the times of a page up', () => {
    const lines = recapPages([recapLines(answer(tram), 'tram croise laroche', fr), recapLines(answer(arret), 'arret x', fr)])[0]!.split('\n')
    expect(aligned(startsOf(lines, /[●○]/))).toBe(true)
  })

  it('fills pages of the body height without cutting a search in two', () => {
    const pages = recapPages([group(2, 'a'), group(3, 'b'), group(3, 'c'), group(1, 'd')])
    expect(pages).toEqual(['a0\na1\nb0\nb1\nb2', 'c0\nc1\nc2\nd0'])
    expect(recapPages([])).toEqual([''])
    expect(recapPages([group(1, 'a'), group(9, 'x')]).map((p) => p.split('\n'))).toEqual([
      ['a0'],
      group(7, 'x'),
      ['x7', 'x8'],
    ])
  })
})
