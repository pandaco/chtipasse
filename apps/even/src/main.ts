// Chtipasse: the glasses home shows at once, the timetable loads behind it in the worker, and the
// phone page edits the favorites both read
import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk'
import { CoreClient } from './core/client.ts'
import { commandArgs, demoFavorites, FAVORITES_KEY, parseFavorites, serializeFavorites, type Favorite } from './favorites.ts'
import { GlassesApp, type Navigation } from './glasses/app.ts'
import { chooseLang, LANG_KEY, parseLangChoice, strings } from './i18n.ts'
import { PhonePage } from './phone/page.ts'
import { phoneStrings } from './phone/strings.ts'
import { applyTheme, parseThemeChoice, THEME_KEY } from './phone/theme.ts'
import { VERSION } from './version.ts'

declare global {
  interface Window {
    /** Called by the host before it moves the page to a background WebView */
    __getStateSnapshot?: () => string
    /** Called by the host with that snapshot once the new WebView has loaded */
    __restoreState?: (snapshot: unknown) => void
  }
}

const say = (line: string) => console.log(line)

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
say(`Chtipasse ${VERSION}`)
const theme = parseThemeChoice(await bridge.getLocalStorage(THEME_KEY))
applyTheme(theme)
// Development only, for the simulator and the store screenshots: ?lang=en forces a language,
// ?at=50.6366,3.0630 a position (the simulator has no GPS), ?now=2026-12-11T08:30 the time of the
// answers (the network sleeps at night)
const devParams = import.meta.env.DEV ? new URLSearchParams(location.search) : new URLSearchParams()
const devAt = devParams.get('at')?.split(',').map(Number)
if (devAt?.length === 2 && devAt.every(Number.isFinite)) {
  const [latitude, longitude] = devAt as [number, number]
  bridge.getAppLocation = async () => ({ latitude, longitude })
}
const language = parseLangChoice(devParams.get('lang') ?? (await bridge.getLocalStorage(LANG_KEY)))
const lang = chooseLang(language, navigator.language)
const t = strings[lang]
const stored = await bridge.getLocalStorage(FAVORITES_KEY)
let favorites: Favorite[] = parseFavorites(stored, demoFavorites(lang))

const devNow = Date.parse(devParams.get('now') ?? '')
const core = new CoreClient(Number.isFinite(devNow) ? devNow / 1000 : undefined)
const timetable = core.prepare().then(
  (prepared) => say(`timetable ready in ${(prepared.elapsedMs / 1000).toFixed(1)} s`),
  (error: unknown) => {
    say(`timetable failed: ${String(error)}`)
    throw error
  },
)
// The failure is shown by the first answer that needs the timetable
timetable.catch(() => undefined)


// A first answer at a big station reads the timetable of each of its lines, seconds on a phone:
// the favorites' answers are asked once ahead, so that opening one from the home is quick
void timetable
  .then(async () => {
    const started = performance.now()
    for (const command of favorites.flatMap((f) => f.commands)) await core.run(commandArgs(command)).catch(() => undefined)
    say(`favorites read ahead in ${((performance.now() - started) / 1000).toFixed(1)} s`)
  })
  .catch(() => undefined)

// The phone page shares this page with the glasses: a saved change shows on them at once. It is
// drawn before the glasses start, which wait on them: with the glasses away or slow to answer,
// the phone must never stay blank
const phone = new PhonePage(document.getElementById('phone')!, favorites, !stored, core, phoneStrings[lang], async (edited) => {
  favorites = edited
  if (!(await bridge.setLocalStorage(FAVORITES_KEY, serializeFavorites(edited)))) say('favorites not saved')
  await app?.favoritesChanged()
}, language, async (choice) => {
  if (!(await bridge.setLocalStorage(LANG_KEY, choice))) say('language not saved')
  const chosen = chooseLang(choice, navigator.language)
  phone.setLanguage(choice, phoneStrings[chosen], demoFavorites(chosen))
  if (phone.showsDemo) favorites = demoFavorites(chosen)
  await app?.setStrings(strings[chosen])
}, theme, async (choice) => {
  if (!(await bridge.setLocalStorage(THEME_KEY, choice))) say('theme not saved')
})
phone.render()

app = new GlassesApp(bridge, core, timetable, () => favorites, t)
await app.start(restored).then(
  () => say(`${favorites.length} favorites`),
  (error: unknown) => say(`glasses not started: ${String(error)}`),
)
