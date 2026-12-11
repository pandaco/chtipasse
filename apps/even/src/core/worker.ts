// Runs the Kotlin core off the main thread: its ports are synchronous (ADR 0002), and only a
// worker allows the synchronous downloads they rely on (ADR 0003)
import { browseQuery, favoriteCommand, prepareTimetable, radarPlaces, runChti, suggestFavorite, type WebSuggestions } from '@chtipasse/core'
import type { CoreRequest, CoreResponse, CoreResult, FavoriteCommand, Place, Suggestions } from './protocol.ts'

self.addEventListener('message', (event: MessageEvent<CoreRequest>) => {
  const request = event.data
  const start = performance.now()
  let response: CoreResponse
  try {
    response = { id: request.id, ok: true, result: handle(request), elapsedMs: performance.now() - start }
  } catch (error) {
    response = { id: request.id, ok: false, error: String(error), elapsedMs: performance.now() - start }
  }
  self.postMessage(response)
})

// Kotlin objects keep their fields behind getters, which postMessage drops: copy them out
function handle(request: CoreRequest): CoreResult {
  switch (request.kind) {
    case 'prepare':
      prepareTimetable()
      return null
    case 'run': {
      const run = runChti(request.args, request.now)
      return { exit: run.exit, out: run.out, err: run.err }
    }
    case 'suggest':
      return plainSuggestions(suggestFavorite(request.input))
    case 'browse':
      return plainSuggestions(browseQuery(request.input))
    case 'favoriteCommand': {
      const result = favoriteCommand(request.text)
      return (result.command == null ? { error: result.error } : { command: result.command }) as FavoriteCommand
    }
    case 'radar':
      return radarPlaces(request.latitude, request.longitude, request.count).map(
        (p): Place => ({
          id: p.id,
          name: p.name,
          kind: p.kind as Place['kind'],
          latitude: p.latitude,
          longitude: p.longitude,
          distance: p.distance,
          bikes: p.bikes ?? null,
          docks: p.docks ?? null,
          modes: [...p.modes] as Place['kind'][],
        }),
      )
  }
}

function plainSuggestions(suggestions: WebSuggestions): Suggestions {
  return { step: suggestions.step, items: suggestions.items.map((i) => ({ label: i.label, text: i.text })) }
}
