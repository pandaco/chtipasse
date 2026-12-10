import { describe, expect, it } from 'vitest'
import { clipTo, columns, textWidth } from './columns.ts'

describe('textWidth', () => {
  it('measures as the glasses font does, kerning included', () => {
    // Widths given by Even Realities' measurement library
    expect(textWidth('Gare Lille Flandres · 50 m')).toBe(216)
    expect(textWidth('Tourcoing Tourcoi…  11 min ○')).toBe(248)
    expect(textWidth('À proximité')).toBe(100)
  })
})

describe('clipTo', () => {
  it('cuts to a width with an ellipsis', () => {
    expect(clipTo('Rihour', 100)).toBe('Rihour')
    const cut = clipTo('Lille Chu - Centre Oscar Lambret', 100)
    expect(cut.endsWith('…')).toBe(true)
    expect(textWidth(cut)).toBeLessThanOrEqual(100)
  })
})

/** Where [word] starts on [line], in pixels */
const end = (line: string, word: string) => textWidth(line.slice(0, line.indexOf(word)))

describe('columns', () => {
  const spec = [
    { align: 'left' as const, gap: 0 },
    { align: 'right' as const, gap: 20 },
    { align: 'left' as const, gap: 5 },
  ]

  it('right-aligns the numbers so that their words line up, headings left alone', () => {
    const lines = columns(['Heading', ['Rihour', '5', 'bikes'], ['Gare Lille Europe', '14', 'bikes']], spec, 556)
    expect(lines[0]).toBe('Heading')
    const [a, b] = [end(lines[1]!, 'bikes'), end(lines[2]!, 'bikes')]
    expect(Math.abs(a - b)).toBeLessThanOrEqual(5)
  })

  it('lets a short row span the rest, and cuts the first column to the width', () => {
    const lines = columns([['Rihour', 'out of service'], ['A very long station name that goes on', '5', 'bikes']], spec, 200)
    expect(lines[0]).toMatch(/^Rihour +out of service$/)
    expect(lines[1]).toMatch(/…/)
    expect(textWidth(lines[1]!)).toBeLessThanOrEqual(205)
  })
})
