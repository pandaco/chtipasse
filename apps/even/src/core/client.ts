import type { ChtiResult, CoreRequest, CoreResponse, FavoriteCommand, Place, Suggestions } from './protocol.ts'

export interface Timed<T> {
  value: T
  elapsedMs: number
}

type Pending = (response: CoreResponse) => void

/** Page-side handle on the core worker: one request at a time, answered in order */
export class CoreClient {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  private readonly pending = new Map<number, Pending>()
  private nextId = 1

  /** [now], in seconds since the epoch, freezes the clock of the answers: development only */
  constructor(private readonly now?: number) {
    this.worker.addEventListener('message', (event: MessageEvent<CoreResponse>) => {
      const resolve = this.pending.get(event.data.id)
      this.pending.delete(event.data.id)
      resolve?.(event.data)
    })
  }

  /** Downloads and indexes the timetable unless it is already in memory */
  async prepare(): Promise<Timed<void>> {
    const response = await this.send({ id: this.nextId++, kind: 'prepare' })
    return { value: undefined, elapsedMs: response.elapsedMs }
  }

  /** Runs a chti command, such as ['--json', 'bus', '10', 'marais'] */
  async run(args: string[]): Promise<Timed<ChtiResult>> {
    const response = await this.send({ id: this.nextId++, kind: 'run', args, now: this.now })
    return { value: response.result as ChtiResult, elapsedMs: response.elapsedMs }
  }

  /** Proposals for a favorite's question being typed (needs the timetable) */
  async suggest(input: string): Promise<Suggestions> {
    return (await this.send({ id: this.nextId++, kind: 'suggest', input })).result as Suggestions
  }

  /** Proposals for a search browsed on the glasses: every line, stop and station (needs the timetable) */
  async browse(input: string): Promise<Suggestions> {
    return (await this.send({ id: this.nextId++, kind: 'browse', input })).result as Suggestions
  }

  /** The command to keep for a favorite's question, or why it cannot be kept */
  async favoriteCommand(text: string): Promise<FavoriteCommand> {
    return (await this.send({ id: this.nextId++, kind: 'favoriteCommand', text })).result as FavoriteCommand
  }

  /** The [count] nearest stops of each mode and V'Lille stations, with their coordinates (needs the timetable) */
  async radar(latitude: number, longitude: number, count: number): Promise<Place[]> {
    return (await this.send({ id: this.nextId++, kind: 'radar', latitude, longitude, count })).result as Place[]
  }

  private send(request: CoreRequest): Promise<CoreResponse & { ok: true }> {
    return new Promise((resolve, reject) => {
      this.pending.set(request.id, (response) =>
        response.ok ? resolve(response) : reject(new Error(response.error)),
      )
      this.worker.postMessage(request)
    })
  }
}
