// Messages between the page and the core worker

export type CoreRequest =
  | { id: number; kind: 'prepare' }
  | { id: number; kind: 'run'; args: string[] }

export interface ChtiResult {
  exit: number
  out: string
  err: string
}

export type CoreResponse =
  | { id: number; ok: true; result: ChtiResult | null; elapsedMs: number }
  | { id: number; ok: false; error: string; elapsedMs: number }
