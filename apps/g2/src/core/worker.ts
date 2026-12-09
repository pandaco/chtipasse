// Runs the Kotlin core off the main thread: its ports are synchronous (ADR 0002), and only a
// worker allows the synchronous downloads they rely on (ADR 0003)
import { prepareTimetable, runChti } from '@chtipasse/core'
import type { CoreRequest, CoreResponse } from './protocol.ts'

self.addEventListener('message', (event: MessageEvent<CoreRequest>) => {
  const request = event.data
  const start = performance.now()
  let response: CoreResponse
  try {
    if (request.kind === 'prepare') {
      prepareTimetable()
      response = { id: request.id, ok: true, result: null, elapsedMs: performance.now() - start }
    } else {
      const run = runChti(request.args)
      response = {
        id: request.id,
        ok: true,
        result: { exit: run.exit, out: run.out, err: run.err },
        elapsedMs: performance.now() - start,
      }
    }
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error), elapsedMs: performance.now() - start }
  }
  self.postMessage(response)
})
