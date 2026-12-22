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
import { parseResponse, type BikeStationsResponse, type Direction, type NearbyResponse } from './core/responses.ts'
import { textWidth } from './columns.ts'
import { BODY_LINES, clip, departureTime, formatAnswer, nearbyPage, recapLines, recapPages, type NearbyPage, type NearbyStart } from './format.ts'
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

const first: NearbyStart = { entry: 0, direction: 0 }
const around = (mode: NearbyResponse['mode'], stops: NearbyResponse['stops']): NearbyResponse => ({ type: 'nearby', mode, stops, bike_stations: [], warnings: [] })
const none = async () => []
const bikes = (stations: NearbyResponse['bike_stations']) => ({ ...around('bike', []), bike_stations: stations })
/** Every page, from the first to the last, none taller than the body */
async function nearbyPages(r: NearbyResponse, departuresOf: Parameters<typeof nearbyPage>[2]): Promise<NearbyPage[]> {
  const pages: NearbyPage[] = []
  for (let start: NearbyStart | null = first; start; start = pages.at(-1)!.next) {
    pages.push(await nearbyPage(r, start, departuresOf, fr))
    expect(pages.at(-1)!.body.split('\n').length).toBeLessThanOrEqual(BODY_LINES)
  }
  return pages
}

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

  it('shows each nearby stop of a mode with its line and next departures, a blank line between', async () => {
    const all = answer(autour) as NearbyResponse
    const flandres = all.stops[1]!
    const tramOnly: NearbyResponse = { ...all, mode: 'tram', stops: [flandres, { ...flandres, id: 'other' }] }
    const page = await nearbyPage(tramOnly, first, async () => [to('Roubaix Eurotéléport')], fr)
    const lines = page.body.split('\n')
    expect(lines).toEqual([
      expect.stringMatching(/^Gare Lille Flandres · Tram · \d+ m$/),
      expect.stringMatching(/^ {3}→ .+ {3}.+ [●○]/),
      '',
      expect.stringMatching(/^Gare Lille Flandres · Tram/),
      expect.stringMatching(/^ {3}→ .+ {3}.+ [●○]/),
    ])
    expect(page).toMatchObject({ range: '', next: null })
  })

  it('keeps every line and direction, over as many pages as it takes, and leaves out rides ending there', async () => {
    const anatole = { id: '7539', name: 'Anatole France', distance_m: 0, lines: [bus('10'), bus('18')] }
    const byLine: Record<string, Direction[]> = {
      '10': [to('Lille Gare Lille Flandres'), to('Lomme Lomme Hegel'), to('Lille Chu - Centre O. Lambret')],
      '18': [to("Villeneuve D Ascq V. D'Ascq Hotel De Ville"), to('Lomme Anatole France'), to('Lomme Hegel'), to('Lille Nord')],
    }
    const pages = await nearbyPages(around('bus', [anatole]), async (_, line) => byLine[line.id]!)
    expect(pages.map((p) => p.range)).toEqual(['1/2', '2/2'])
    expect(pages[0]!.body.split('\n')).toHaveLength(4)
    expect(pages[1]!.body).toMatch(/^Anatole France · Bus 18 · 0 m\n/)
    const text = pages.map((p) => p.body).join('\n')
    for (const headsign of ['Flandres', 'Lomme Hegel', 'Lambret', 'Villeneuve', 'Lille Nord']) expect(text).toContain(headsign)
    expect(text).not.toContain('→ Lomme Anatole France')
  })

  it('goes on over the next page, under its header, with a line of more directions than a page holds', async () => {
    const stop = { id: '1', name: 'Rihour', distance_m: 100, lines: [bus('1'), bus('2')] }
    const many = Array.from({ length: 8 }, (_, i) => to(`Terminus ${i}`))
    const pages = await nearbyPages(around('bus', [stop]), async (_, line) => (line.id === '1' ? many : [to('Ailleurs')]))
    expect(pages.map((p) => p.range)).toEqual(['1/2', '1-2/2'])
    expect(pages[1]!.body.split('\n')).toEqual([
      'Rihour · Bus 1 · 100 m',
      expect.stringContaining('Terminus 6'),
      expect.stringContaining('Terminus 7'),
      '',
      'Rihour · Bus 2 · 100 m',
      expect.stringContaining('Ailleurs'),
    ])
  })

  it('shows a bus line at its nearest stop only, a metro line at every station', async () => {
    const metro = { ...bus('M1'), mode: 'metro' as const }
    const stops = [
      { id: '1', name: 'Rihour', distance_m: 100, lines: [bus('14'), metro] },
      { id: '2', name: 'Republique', distance_m: 400, lines: [bus('14'), bus('18'), metro] },
    ]
    const headers = async (mode: 'bus' | 'metro') =>
      (await nearbyPages(around(mode, stops), async () => [to('Loin')])).flatMap((p) => p.body.split('\n').filter((l) => l.includes(' m') && !l.includes('→')))
    expect(await headers('bus')).toEqual(['Rihour · Bus 14 · 100 m', 'Republique · Bus 18 · 400 m'])
    expect(await headers('metro')).toHaveLength(2)
  })

  it('says so when a line has no departure', async () => {
    const stop = { id: '1', name: 'Rihour', distance_m: 100, lines: [bus('N1')] }
    expect((await nearbyPage(around('bus', [stop]), first, none, fr)).body).toBe(`Rihour · Bus N1 · 100 m\n   ${fr.noDeparture}`)
  })

  it('reads the departures of the lines of the page only', async () => {
    const stops = Array.from({ length: 40 }, (_, i) => ({ id: `${i}`, name: `Arret ${i}`, distance_m: 10 * i, lines: [bus(`${i}`)] }))
    let asked = 0
    const page = await nearbyPage(around('bus', stops), first, async () => (asked++, [to('Loin')]), fr)
    expect(page).toMatchObject({ range: '1-2/40', next: { entry: 2, direction: 0 } })
    expect(asked).toBe(2)
  })

  it('shows every V-Lille station within a kilometre, one a line with bikes and docks', async () => {
    const [near] = (answer(autour) as NearbyResponse).bike_stations
    const far = { ...near!, name: 'Loin', distance_m: 1500 }
    const [only] = await nearbyPages(bikes([near!, far]), none)
    expect(only!.body.split('\n')).toEqual([expect.stringMatching(/^Rihour +\d+ m +\d+ +vélos? +\d+ +places?$/)])
    expect((await nearbyPage(bikes([far]), first, none, fr)).body).toBe('Rien à moins d’1 km')
    const pages = await nearbyPages(bikes([...Array.from({ length: 16 }, (_, i) => ({ ...near!, name: `Station ${i}` })), far]), none)
    expect(pages.map((p) => p.range)).toEqual(['1-7/16', '8-14/16', '15-16/16'])
    expect(pages.flatMap((p) => p.body.split('\n'))).toHaveLength(16)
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
