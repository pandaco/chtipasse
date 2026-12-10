// Columns in the glasses font: its letters have different widths and it has no tabs, so a column
// starts where spaces bring it, measured with the font's own widths. A space is 5 px: a column
// lands within 2 px of where it should.
import { GLYPHS, KERN, LEFT_CLASS, RIGHT_CLASS, WIDTHS } from './glyph-widths.ts'

const index = new Map([...GLYPHS].map((g, i) => [g, i]))
/** A glyph not in the table: about a letter */
const OTHER = 12
const SPACE = 5

/** Pixel width of [text] on one line of the glasses */
export function textWidth(text: string): number {
  const glyphs = [...text]
  let width = 0
  for (const [i, g] of glyphs.entries()) {
    const at = index.get(g)
    width += at === undefined ? OTHER : WIDTHS[at]!
    const next = index.get(glyphs[i + 1] ?? '')
    if (at !== undefined && next !== undefined) width += KERN[LEFT_CLASS[at]!]![RIGHT_CLASS[next]!]!
  }
  return width
}

/** [text] cut with an ellipsis to fit [width] pixels */
export function clipTo(text: string, width: number): string {
  if (textWidth(text) <= width) return text
  let cut = text
  while (cut.length > 1 && textWidth(`${cut.trimEnd()}…`) > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

export interface Column {
  align: 'left' | 'right'
  /** Pixels before the column, from the previous one */
  gap: number
}

/** A line of cells, or a line of its own that the columns leave alone (a heading) */
export type Row = string[] | string

/**
 * The rows as lines, each column as wide as its widest cell, numbers and times right-aligned so
 * that their units line up. The first column is cut to keep every line within [width] pixels;
 * with [fill], it is as wide as that leaves, so that the last column ends at [width].
 * A row with fewer cells than columns ends with a cell that spans the rest, from its column's start
 * ("no departure" where the times go).
 */
export function columns(rows: Row[], spec: Column[], width: number, fill = false): string[] {
  const tables = rows.filter((r): r is string[] => Array.isArray(r))
  const spans = (r: string[], c: number) => c > 0 && c === r.length - 1 && r.length < spec.length
  const widest = spec.map((_, c) =>
    Math.max(0, ...tables.map((r) => (r[c] === undefined || spans(r, c) ? 0 : textWidth(r[c]!)))),
  )
  const rest = spec.slice(1).reduce((sum, col, c) => sum + col.gap + widest[c + 1]!, 0)
  // [fill]: the first column takes what is left, the last ends at [width]
  widest[0] = fill ? Math.max(0, width - rest) : Math.min(widest[0]!, Math.max(0, width - rest))
  const starts: number[] = []
  spec.forEach((col, c) => starts.push(c === 0 ? 0 : starts[c - 1]! + widest[c - 1]! + col.gap))
  return rows.map((row) => {
    if (!Array.isArray(row)) return row
    let line = ''
    for (const [c, raw] of row.entries()) {
      const col = spec[c]!
      const cell = c === 0 ? clipTo(raw, widest[0]!) : raw
      const at = col.align === 'right' && !spans(row, c) ? starts[c]! + widest[c]! - textWidth(cell) : starts[c]!
      // At least a space between two cells. A right-aligned cell rather ends short of its edge,
      // so that what follows it is not pushed a space further
      const room = (at - textWidth(line)) / SPACE
      const spaces = Math.max(c === 0 ? 0 : 1, col.align === 'right' ? Math.floor(room) : Math.round(room))
      line += ' '.repeat(spaces) + cell
    }
    return line.trimEnd()
  })
}
