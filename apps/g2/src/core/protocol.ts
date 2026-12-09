// Messages between the page and the core worker

export type CoreRequest =
  | { id: number; kind: 'prepare' }
  | { id: number; kind: 'run'; args: string[] }
  | { id: number; kind: 'suggest'; input: string }
  | { id: number; kind: 'browse'; input: string }
  | { id: number; kind: 'favoriteCommand'; text: string }

export interface ChtiResult {
  exit: number
  out: string
  err: string
}

/** Proposals while typing a favorite's question or browsing a search (texts from the core, in French) */
export interface Suggestions {
  step: string
  items: { label: string; text: string }[]
}

/** The command to keep for a favorite's question, or the code of why it cannot be kept */
export type FavoriteCommand = { command: string } | { error: 'empty' | 'not_understood' | 'nearby' | 'incomplete' }

export type CoreResult = ChtiResult | Suggestions | FavoriteCommand | null

export type CoreResponse =
  | { id: number; ok: true; result: CoreResult; elapsedMs: number }
  | { id: number; ok: false; error: string; elapsedMs: number }
