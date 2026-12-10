// Search on the glasses, without a keyboard: the core's proposals become a list, one step at a
// time (mode, line, stop, direction), turned in pages when they outnumber what a list holds.
import type { Suggestions } from '../core/protocol.ts'
import { choiceLabel, type Strings } from '../i18n.ts'

/** Items a glasses list holds, and bytes an item may take */
export const LIST_MAX = 20
const ITEM_BYTES = 63

/** What choosing a list item does */
export type SearchAction =
  | { kind: 'run' }
  | { kind: 'choose'; text: string }
  | { kind: 'page'; page: number }
  | { kind: 'back' }

export interface SearchEntry {
  label: string
  action: SearchAction
}

/** Proposals shown on one page: the list keeps room for « run », « previous » and « more » */
export function pageSize(runnable: boolean): number {
  return LIST_MAX - 2 - (runnable ? 1 : 0)
}

/**
 * The list for one step: « show departures » first when the search typed so far can run, then a
 * page of proposals between « previous » and « more ». A dead end offers to go back.
 */
export function searchEntries(suggestions: Suggestions, runnable: boolean, page: number, t: Strings): SearchEntry[] {
  const size = pageSize(runnable)
  const pages = Math.max(1, Math.ceil(suggestions.items.length / size))
  const shown = Math.min(Math.max(0, page), pages - 1)
  const entries: SearchEntry[] = []
  if (runnable) entries.push({ label: t.showDepartures, action: { kind: 'run' } })
  if (shown > 0) entries.push({ label: t.previous, action: { kind: 'page', page: shown - 1 } })
  for (const item of suggestions.items.slice(shown * size, (shown + 1) * size)) {
    entries.push({ label: listLabel(choiceLabel(item.label, t)), action: { kind: 'choose', text: item.text } })
  }
  if (shown < pages - 1) entries.push({ label: t.more, action: { kind: 'page', page: shown + 1 } })
  if (entries.length === 0) entries.push({ label: t.back, action: { kind: 'back' } })
  return entries
}

/** A proposal's label without its emoji (the glasses font has none), cut to fit a list item */
export function listLabel(label: string): string {
  const text = label.replace(/^[^\p{L}\p{N}→]+/u, '').trim() || label.trim()
  const encoder = new TextEncoder()
  if (encoder.encode(text).length <= ITEM_BYTES) return text
  let cut = text
  while (encoder.encode(`${cut}…`).length > ITEM_BYTES) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

/** A chosen proposal that ends the question (no trailing space) runs at once when it can */
export function endsQuestion(text: string): boolean {
  return !text.endsWith(' ')
}

/** The step's title, in English when there is a translation */
export function stepTitle(step: string, t: Strings): string {
  return t.steps[step] ?? step
}
