// Chtipasse on the glasses: the home shows at once, the timetable loads behind it in the worker
import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk'
import { CoreClient } from './core/client.ts'
import { FAVORITES_KEY, parseFavorites, type Favorite } from './favorites.ts'
import { GlassesApp, type Navigation } from './glasses/app.ts'
import { detectLang, strings } from './i18n.ts'

declare global {
  interface Window {
    /** Called by the host before it moves the page to a background WebView */
    __getStateSnapshot?: () => string
    /** Called by the host with that snapshot once the new WebView has loaded */
    __restoreState?: (snapshot: unknown) => void
  }
}

const log = document.getElementById('log')!
const say = (line: string) => {
  console.log(line)
  log.textContent += `${line}\n`
}

// The host may hand the snapshot back before the app is ready: keep it until then
let app: GlassesApp | undefined
let restored: Partial<Navigation> | undefined
window.__getStateSnapshot = () => JSON.stringify({ navigation: app?.navigation ?? restored ?? {} })
window.__restoreState = (snapshot) => {
  try {
    const state = (typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot) as {
      navigation?: Partial<Navigation>
    }
    restored = state?.navigation
  } catch {
    restored = undefined
  }
}

const bridge = await waitForEvenAppBridge()
const t = strings[detectLang(navigator.language)]
let favorites: Favorite[] = parseFavorites(await bridge.getLocalStorage(FAVORITES_KEY))

const core = new CoreClient()
const timetable = core.prepare().then(
  (prepared) => say(`timetable ready in ${(prepared.elapsedMs / 1000).toFixed(1)} s`),
  (error: unknown) => {
    say(`timetable failed: ${String(error)}`)
    throw error
  },
)
// The failure is shown by the first answer that needs the timetable
timetable.catch(() => undefined)

app = new GlassesApp(bridge, core, timetable, () => favorites, t)
await app.start(restored)
say(`${favorites.length} favorites`)

// The phone page (step 4) writes the favorites; reread them when the user comes back here
window.addEventListener('focus', async () => {
  favorites = parseFavorites(await bridge.getLocalStorage(FAVORITES_KEY))
})
