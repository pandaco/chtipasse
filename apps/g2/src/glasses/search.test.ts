import { describe, expect, it } from 'vitest'
import { strings } from '../i18n.ts'
import { nearbyArgs } from './nearby.ts'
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

describe('nearbyArgs', () => {
  it('asks the core around the position, for every mode or one', () => {
    const here = { latitude: 50.636612, longitude: 3.063014 }
    expect(nearbyArgs(0, here)).toEqual(['--json', 'autour', '50.63661', '3.06301'])
    expect(nearbyArgs(4, here)).toEqual(['--json', 'autour', 'velo', '50.63661', '3.06301'])
  })
})
