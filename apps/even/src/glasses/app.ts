// Glasses navigation: home list → answer (refreshed every 30 s) → back with a double tap.
// An answer shows a favorite's searches at a glance, Nearby's kinds of transport, or a search browsed
// step by step in a list; swipes move the home selection, or turn the answer's pages.
import {
  AppLocationAccuracy,
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  ListContainerProperty,
  ListItemContainerProperty,
  OsEventTypeList,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk'
import type { CoreClient } from '../core/client.ts'
import type { Suggestions } from '../core/protocol.ts'
import { parseResponse, type ChtiResponse, type Direction, type Line, type NearbyResponse, type NearbyStop, type Warning } from '../core/responses.ts'
import { commandArgs, favoritePictogram, type Favorite } from '../favorites.ts'
import type { Row } from '../columns.ts'
import { formatAnswer, nearbyPage, recapLines, recapPages, timesNote, type Answer, type NearbyStart } from '../format.ts'
import type { Strings } from '../i18n.ts'
import {
  NEARBY_MODES,
  nearestArgs,
  lineStopArgs,
  nearbyArgs,
  nearbyOrder,
  type NearbyMode,
  type Position,
} from './nearby.ts'
import {
  ANSWER,
  answerContents,
  answerPage,
  sameAnswerLayout,
  HOME,
  homeContents,
  homeIcon,
  homeItems,
  homePage,
  messagePage,
  searchPage,
  type Page,
  type PageImage,
  type PagePosition,
  RADAR,
  radarPage,
} from './pages.ts'
import { pictogramPng, preparePictograms } from './pictograms.ts'
import { radarPngs } from './radar-draw.ts'
import { modesByDistance, pickPlaces, RADAR_MAX, radarList, type RadarPlace } from './radar.ts'
import { endsQuestion, searchEntries, stepTitle, type SearchEntry } from './search.ts'

export const REFRESH_MS = 30_000
const LOCATION_TIMEOUT_MS = 10_000
/** Stops of each mode and V'Lille stations asked for the Radar, before keeping the nearest */
const RADAR_PER_MODE = 6

/**
 * The Radar's places are asked again after this: walking, a couple of hundred metres, and bikes and
 * docks change slowly. A tap on the Radar asks at once.
 */
const RADAR_REFRESH_MS = 120_000

const samePng = (a: number[] | undefined, b: number[] | undefined) =>
  a !== undefined && b !== undefined && a.length === b.length && a.every((v, i) => v === b[i])

/** Where the phone was and what was around it, for the Radar */
interface RadarData {
  position: Position
  places: RadarPlace[]
  /** Nearby's pages after the Radar */
  order: NearbyMode[]
  at: number
}

/** A position younger than this serves again: swiping through Nearby's modes does not ask anew */
const POSITION_MAX_AGE_MS = 60_000

/** What survives the phone going to the background */
export interface Navigation {
  view: 'home' | 'answer' | 'message' | 'search'
  selected: number
  /** What the answer shows: a favorite's searches, Nearby's modes, or the browsed search */
  source: 'favorite' | 'nearby' | 'search'
  favorite: number
  /** The search of the favorite, or the mode of Nearby, being shown */
  position: number
  /** The search browsed on the glasses: what is chosen so far, the steps before, the list page */
  query: string
  queryBefore: string[]
  queryPage: number
  /** The browsed search's command, once run */
  command: string
  /** Nearby's kinds of transport within reach, the nearest first; null until the position is known */
  nearbyOrder: NearbyMode[] | null
  /** The page shown of that kind's stops or stations */
  nearbyPage: number
}

/** What is known of the pages of one of Nearby's kinds */
interface NearbyPages {
  /** Where the first page was asked from: the next ones follow it, whatever the steps taken since */
  position: Position
  /** What is around there: asked again for V'Lille only, whose bikes and docks change */
  around: NearbyResponse
  /** Where each page starts, as far as they are known: the one after the page shown at most */
  starts: NearbyStart[]
}

export class GlassesApp {
  private nav: Navigation = {
    view: 'home',
    selected: 0,
    source: 'favorite',
    favorite: 0,
    position: 0,
    query: '',
    queryBefore: [],
    queryPage: 0,
    command: '',
    nearbyOrder: null,
    nearbyPage: 0,
  }
  private started = false
  /** Bumped on every page change, so late answers and images of a left page are dropped */
  private generation = 0
  private shownAnswer: Answer | null = null
  private refreshTimer: ReturnType<typeof setInterval> | undefined
  private imageQueue: Promise<unknown> = Promise.resolve()
  /** The list shown while browsing a search, to know what a tap on an item does */
  private searchList: SearchEntry[] = []
  /** Last position the phone gave, and when: reused while fresh, or when a new one does not come in time */
  private lastPosition: Position | null = null
  private lastPositionAt = 0
  /** What the Radar shows: drawn again only when it changes */
  private radarShown = ''
  private radarData: RadarData | null = null
  /** The Radar's two halves last sent, not to send an unchanged one again */
  private radarSent: number[][] = []
  /** How many lines the Radar's list had when shown */
  private radarCount = 0
  private radarLoading: Promise<RadarData | null> | null = null
  private nearbyPages: Partial<Record<NearbyMode, NearbyPages>> = {}
  /** A page of Nearby is being read: whether another follows it is not known yet */
  private nearbyReading = false
  /** A swipe down came meanwhile: done once it is known where it leads */
  private swipeAhead = false
  /** A favorite's searches at a glance, page by page, and their legend: swipes turn the pages without asking again */
  private recap: string[] = []
  private recapNote = ''
  /** Once the timetable is there, search steps follow each other without a loading page between */
  private timetableReady = false

  constructor(
    private readonly bridge: EvenAppBridge,
    private readonly core: CoreClient,
    private readonly timetable: Promise<unknown>,
    private readonly favorites: () => Favorite[],
    private t: Strings,
  ) {
    preparePictograms()
    timetable.then(
      () => (this.timetableReady = true),
      () => undefined,
    )
  }

  get navigation(): Navigation {
    return { ...this.nav, queryBefore: [...this.nav.queryBefore], nearbyOrder: this.nav.nearbyOrder && [...this.nav.nearbyOrder] }
  }

  /** Shows the saved place, or home; gestures are listened to from here */
  async start(restored?: Partial<Navigation>): Promise<void> {
    this.nav = { ...this.nav, ...restored }
    this.bridge.onEvenHubEvent((event) => void this.onEvent(event))
    if (this.nav.view === 'answer' && this.currentCommand() !== null) await this.openAnswer()
    else if (this.nav.view === 'search') await this.showSearch()
    else await this.showHome()
  }

  /** Another language chosen on the phone: the page shown is drawn again in it */
  async setStrings(t: Strings): Promise<void> {
    this.t = t
    if (this.nav.view === 'answer') await this.openAnswer()
    else if (this.nav.view === 'search') await this.showSearch()
    else await this.showHome()
  }

  /** Favorites edited on the phone: the home shows them, an answer whose favorite is gone goes home */
  async favoritesChanged(): Promise<void> {
    if (this.nav.view === 'home') await this.showHome()
    else if (this.nav.view === 'answer' && this.nav.source === 'favorite' && !this.currentFavorite()) await this.showHome()
  }

  // Pages ----------------------------------------------------------------------------------

  private async show(page: Page): Promise<number> {
    const generation = ++this.generation
    const lists = page.lists ?? []
    const layout = {
      containerTotalNum: page.texts.length + page.images.length + lists.length,
      // Each container needs its own stacking order: the event layer stays at the back
      textObject: page.texts.map((text, z) => new TextContainerProperty({ ...text, zOrderIndex: z })),
      imageObject: page.images.map(
        (i, z) => new ImageContainerProperty({ ...i.container, zOrderIndex: page.texts.length + z }),
      ),
      listObject: lists.map(
        ({ items, ...list }, z) =>
          new ListContainerProperty({
            ...list,
            zOrderIndex: page.texts.length + page.images.length + z,
            itemContainer: new ListItemContainerProperty({
              itemCount: items.length,
              itemWidth: 0,
              isItemSelectBorderEn: 1,
              itemName: items,
            }),
          }),
      ),
    }
    if (this.started) await this.bridge.rebuildPageContainer(new RebuildPageContainer(layout))
    else {
      const created = await this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer(layout))
      this.started = true
      // A page reloaded inside the running app finds the glasses page already there: replace it
      if (created !== StartUpPageCreateResult.success) await this.bridge.rebuildPageContainer(new RebuildPageContainer(layout))
    }
    for (const image of page.images) this.sendImage(image, generation)
    return generation
  }

  /** One image at a time (SDK rule), and none for a page already left */
  private sendImage(image: PageImage, generation: number): void {
    const { container } = image
    this.imageQueue = this.imageQueue.then(async () => {
      if (generation !== this.generation) return
      const imageData = 'png' in image ? await image.png : await pictogramPng(image.pictogram)
      await this.bridge.updateImageRawData(new ImageRawDataUpdate({ ...container, imageData }))
    })
  }

  private upgrade(id: number, name: string, content: string) {
    return this.bridge.textContainerUpgrade(
      new TextContainerUpgrade({ containerID: id, containerName: name, content: content || ' ' }),
    )
  }

  // Home -----------------------------------------------------------------------------------

  private async showHome(): Promise<void> {
    this.stopRefresh()
    this.nav.view = 'home'
    const favorites = this.favorites()
    this.nav.selected = Math.min(this.nav.selected, homeItems(favorites).length - 1)
    await this.show(homePage(favorites, this.nav.selected, this.t))
  }

  private async moveSelection(step: number): Promise<void> {
    const favorites = this.favorites()
    const count = homeItems(favorites).length
    const next = Math.max(0, Math.min(count - 1, this.nav.selected + step))
    if (next === this.nav.selected) return
    const before = homeContents(favorites, this.nav.selected, this.t)
    this.nav.selected = next
    // Nearby selected: the position and the Radar's places are read meanwhile
    if (homeItems(favorites)[next]?.kind === 'nearby') void this.loadRadar().catch(() => undefined)
    const after = homeContents(favorites, next, this.t)
    // Another page of favorites is a new page; on the same one only the texts that changed are
    // written again, the pictograms stay
    if (after.page !== before.page) return this.showHome()
    for (const [i, icon] of after.icons.entries()) {
      if (icon.selected !== before.icons[i]?.selected) this.sendImage(homeIcon(i, icon), this.generation)
    }
    if (after.footer !== before.footer) await this.upgrade(HOME.footer.id, HOME.footer.name, after.footer)
  }

  private async openSelection(): Promise<void> {
    const item = homeItems(this.favorites())[this.nav.selected]
    if (item?.kind === 'favorite') {
      this.nav.source = 'favorite'
      this.nav.favorite = item.index
      this.nav.position = 0
      this.recap = []
      await this.openAnswer()
    } else if (item?.kind === 'nearby') {
      this.nav.source = 'nearby'
      this.nav.position = 0
      this.nav.nearbyOrder = null
      this.nav.nearbyPage = 0
      this.nearbyPages = {}
      await this.openAnswer()
    } else if (item?.kind === 'search') {
      this.nav.query = ''
      this.nav.queryBefore = []
      this.nav.queryPage = 0
      await this.showSearch()
    }
  }

  // Search ---------------------------------------------------------------------------------

  /** The list for the search chosen so far; the timetable must be there to propose anything */
  private async showSearch(): Promise<void> {
    this.stopRefresh()
    this.nav.view = 'search'
    const generation = this.timetableReady
      ? ++this.generation
      : await this.show(messagePage(this.t.search, this.t.loadingTimetable))
    let suggestions: Suggestions
    let runnable: boolean
    try {
      await this.timetable
      suggestions = await this.core.browse(this.nav.query)
      runnable = (await this.searchCommand(this.nav.query)) !== null
    } catch (error) {
      if (generation === this.generation) await this.show(messagePage(this.t.loadingFailed, String(error)))
      return
    }
    if (generation !== this.generation || this.nav.view !== 'search') return
    this.searchList = searchEntries(suggestions, runnable, this.nav.queryPage, this.t)
    await this.show(searchPage(stepTitle(suggestions.step, this.t), this.searchList))
  }

  /** The command for what is chosen so far, or null while the question is incomplete */
  private async searchCommand(query: string): Promise<string | null> {
    if (!query.trim()) return null
    const result = await this.core.favoriteCommand(query)
    return 'command' in result ? result.command : null
  }

  private async chooseSearchEntry(index: number): Promise<void> {
    const entry = this.searchList[index]
    if (!entry) return
    switch (entry.action.kind) {
      case 'run':
        await this.runSearch()
        return
      case 'page':
        this.nav.queryPage = entry.action.page
        return this.showSearch()
      case 'back':
        return this.searchBack()
      case 'choose': {
        const text = entry.action.text
        // A choice that ends the question runs at once; back from its answer, this list again
        if (endsQuestion(text) && (await this.runSearch(text))) return
        this.nav.queryBefore.push(this.nav.query)
        this.nav.query = text
        this.nav.queryPage = 0
        return this.showSearch()
      }
    }
  }

  /** One step back in the search, or home from its first step */
  private async searchBack(): Promise<void> {
    const before = this.nav.queryBefore.pop()
    if (before === undefined) return this.showHome()
    this.nav.query = before
    this.nav.queryPage = 0
    await this.showSearch()
  }

  /** Shows the answer to [query]; false when it is not a whole question yet */
  private async runSearch(query = this.nav.query): Promise<boolean> {
    const command = await this.searchCommand(query)
    if (command === null) return false
    this.nav.source = 'search'
    this.nav.command = command
    this.nav.position = 0
    await this.openAnswer()
    return true
  }

  // Answer ---------------------------------------------------------------------------------

  private currentFavorite(): Favorite | undefined {
    return this.favorites()[this.nav.favorite]
  }

  /** The searches swiped through: a favorite's, Nearby's modes, or the one browsed search */
  private positionCount(): number {
    switch (this.nav.source) {
      case 'favorite':
        return Math.max(1, this.recap.length)
      case 'nearby':
        // The Radar first, then a page per kind of transport within reach
        return this.nav.nearbyOrder?.length ? this.nav.nearbyOrder.length + 1 : 1
      case 'search':
        return 1
    }
  }

  /** The browsed search's command, or null when there is nothing to show; a favorite runs all of its own */
  private currentCommand(): string | null {
    switch (this.nav.source) {
      case 'favorite':
        return this.currentFavorite() ? '' : null
      case 'nearby':
        return ''
      case 'search':
        return this.nav.command || null
    }
  }

  /** The pictogram the answer will have, when it is known before asking */
  private expectedPictogram(): Answer['pictogram'] {
    if (this.nav.source === 'favorite') {
      const favorite = this.currentFavorite()
      return favorite ? favoritePictogram(favorite) : null
    }
    if (this.nav.source === 'nearby' && this.nav.nearbyOrder?.length && this.nav.position > 0) {
      const mode = this.nearbyMode()
      return mode === 'velo' ? 'bike' : mode
    }
    return null
  }

  private answerTitle(): string {
    if (this.nav.source === 'favorite') return this.currentFavorite()?.name ?? ''
    return this.nav.source === 'nearby' ? this.t.nearby : this.t.search
  }

  private async openAnswer(): Promise<void> {
    this.stopRefresh()
    this.nav.view = 'answer'
    this.shownAnswer = null
    this.radarShown = ''
    // The Radar already read, as Nearby was selected: drawn at once, with no waiting page
    if (this.onRadar() && this.radarFresh()) {
      await this.refresh(++this.generation)
    } else {
      const waiting = this.nav.source === 'nearby' && !this.positionFresh() ? this.t.locating : this.t.searching
      // The waiting page already has the answer's pictogram: the answer then only changes the
      // texts, and the pictogram, sent once, stays on screen
      const loading: Answer = { pictogram: this.expectedPictogram(), title: this.answerTitle(), subtitle: this.nearbyModeName(), body: waiting, note: '' }
      this.expectNearby()
      const generation = await this.show(answerPage(loading, null))
      this.shownAnswer = loading
      await this.refresh(generation)
    }
    this.startRefresh()
  }

  /** Another page of the same kind: only the texts change, the pictogram stays on screen */
  private async turnNearbyPage(): Promise<void> {
    this.stopRefresh()
    this.expectNearby()
    const generation = ++this.generation
    if (this.shownAnswer) await this.render({ ...this.shownAnswer, subtitle: this.nearbyModeName(), body: this.t.searching })
    if (generation !== this.generation) return
    await this.refresh(generation)
    this.startRefresh()
  }

  private expectNearby(): void {
    this.nearbyReading = this.nav.source === 'nearby' && !this.onRadar()
    this.swipeAhead = false
  }

  private startRefresh(): void {
    // A page opened while this one was being read may have started its own timer
    this.stopRefresh()
    if (this.nav.view !== 'answer') return
    this.refreshTimer = setInterval(() => void this.refresh(this.generation), REFRESH_MS)
  }

  /** The page shown of one of Nearby's kinds, and where the next one starts */
  private async refreshNearby(generation: number): Promise<void> {
    const mode = this.nearbyMode()
    const known = this.nearbyPages[mode]
    // Back from the background, the pages read before are gone: from the first one again
    if (!known?.starts[this.nav.nearbyPage]) this.nav.nearbyPage = 0
    const index = this.nav.nearbyPage
    // The first page follows the phone, the next ones follow the first: nothing is skipped or seen
    // twice when walking
    const position = index > 0 && known ? known.position : await this.locate()
    if (generation !== this.generation) return
    if (!position) {
      this.nearbyReading = false
      return this.render({ pictogram: null, title: this.t.noPosition, subtitle: '', body: this.t.noPositionHelp, note: '' })
    }
    await this.timetable
    await this.ensureNearbyOrder(position)
    if (this.nav.nearbyOrder?.length === 0) {
      if (generation !== this.generation) return
      this.nearbyReading = false
      return this.render({ pictogram: null, title: this.t.nearby, subtitle: '', body: this.t.nothingNear, note: '' })
    }
    let around: NearbyResponse
    if (index > 0 && known && mode !== 'velo') around = known.around
    else {
      const response = await this.runCore(nearbyArgs(mode, position))
      if (response.type !== 'nearby') {
        if (generation !== this.generation) return
        this.nearbyReading = false
        return this.render(formatAnswer(response, this.t))
      }
      around = response
    }
    const starts = index > 0 && known ? known.starts.slice(0, index + 1) : [{ entry: 0, direction: 0 }]
    const page = await nearbyPage(around, starts[index]!, (stop, line) => this.lineDepartures(stop, line), this.t)
    if (generation !== this.generation || this.nav.view !== 'answer') return
    if (page.next) starts.push(page.next)
    this.nearbyPages[mode] = { position, around, starts }
    this.nearbyReading = false
    await this.render({
      pictogram: mode === 'velo' ? 'bike' : mode,
      title: this.t.nearby,
      subtitle: [this.nearbyModeName(), page.range].filter(Boolean).join(' · '),
      body: page.body,
      note: '',
    })
    if (this.swipeAhead) {
      this.swipeAhead = false
      await this.movePosition(1)
    }
  }

  /** The kind of transport shown by Nearby, in words; none on the Radar and elsewhere */
  private nearbyModeName(): string {
    if (this.nav.source !== 'nearby' || this.onRadar()) return ''
    return this.t.nearbyModes[NEARBY_MODES.indexOf(this.nearbyMode())] ?? ''
  }

  /** Whether another page of the kind shown follows the one on screen */
  private nearbyGoesOn(): boolean {
    if (this.nav.source !== 'nearby' || this.onRadar()) return false
    return this.nearbyPages[this.nearbyMode()]?.starts[this.nav.nearbyPage + 1] !== undefined
  }

  /** Sorted once, when Nearby opens: the pages do not move under the swipes afterwards */
  private async ensureNearbyOrder(position: Position): Promise<void> {
    if (this.nav.nearbyOrder === null) {
      // The nearest stop or station of each kind, gathered to sort the kinds
      const nearest: NearbyResponse = { type: 'nearby', mode: 'all', stops: [], bike_stations: [], warnings: [] }
      for (const mode of NEARBY_MODES) {
        const r = await this.runCore(nearestArgs(mode, position))
        if (r.type !== 'nearby') continue
        nearest.stops.push(...r.stops)
        nearest.bike_stations.push(...r.bike_stations)
      }
      this.nav.nearbyOrder = nearbyOrder(nearest)
    }
  }

  private nearbyMode(): NearbyMode {
    // Page 0 is the Radar
    return this.nav.nearbyOrder?.[this.nav.position - 1] ?? 'bus'
  }

  private positionFresh(): boolean {
    return this.lastPosition !== null && Date.now() - this.lastPositionAt < POSITION_MAX_AGE_MS
  }

  private async locate(): Promise<Position | null> {
    if (this.positionFresh()) return this.lastPosition
    try {
      const fix = await this.bridge.getAppLocation({
        accuracy: AppLocationAccuracy.High,
        timeoutMs: LOCATION_TIMEOUT_MS,
      })
      if (fix) {
        this.lastPosition = { latitude: fix.latitude, longitude: fix.longitude }
        this.lastPositionAt = Date.now()
      }
    } catch {
      // No position this time: the last one, if any, still serves
    }
    return this.lastPosition
  }

  /** Runs the current search again; the page is rebuilt only when its layout changes */
  private async refresh(generation: number): Promise<void> {
    const command = this.currentCommand()
    if (command === null) return
    let answer: Answer
    try {
      if (this.nav.source === 'favorite') return await this.refreshRecap(generation)
      if (this.onRadar()) return await this.refreshRadar(generation)
      if (this.nav.source === 'nearby') return await this.refreshNearby(generation)
      await this.timetable
      answer = formatAnswer(await this.runCore(commandArgs(command)), this.t)
    } catch (error) {
      answer = { pictogram: null, title: this.t.loadingFailed, subtitle: '', body: String(error), note: '' }
    }
    if (generation !== this.generation || this.nav.view !== 'answer') return
    this.nearbyReading = false
    await this.render(answer)
  }

  private onRadar(): boolean {
    return this.nav.source === 'nearby' && this.nav.position === 0
  }

  private radarFresh(): boolean {
    return this.radarData !== null && Date.now() - this.radarData.at < RADAR_REFRESH_MS
  }

  /**
   * Where the phone is and what is around it: read again once older than RADAR_REFRESH_MS. Asked
   * as soon as Nearby is selected on the home, so that opening it finds the Radar ready.
   */
  private loadRadar(): Promise<RadarData | null> {
    if (this.radarFresh()) return Promise.resolve(this.radarData)
    this.radarLoading ??= (async () => {
      const position = await this.locate()
      if (!position) return null
      await this.timetable
      const around = await this.core.radar(position.latitude, position.longitude, RADAR_PER_MODE)
      this.radarData = { position, places: pickPlaces(around), order: modesByDistance(around), at: Date.now() }
      return this.radarData
    })().finally(() => {
      this.radarLoading = null
    })
    return this.radarLoading
  }

  /** The Radar: the places around drawn where they are, the nearest in words beside them */
  private async refreshRadar(generation: number): Promise<void> {
    const data = await this.loadRadar()
    if (generation !== this.generation || this.nav.view !== 'answer') return
    if (!data) {
      this.radarShown = ''
      return this.render({ pictogram: null, title: this.t.noPosition, subtitle: '', body: this.t.noPositionHelp, note: '' })
    }
    const { position, places } = data
    // The pages after the Radar, from the same places: no other question to the core
    this.nav.nearbyOrder ??= data.order
    if (places.length === 0) {
      this.radarShown = ''
      return this.render({ pictogram: null, title: this.t.nearby, subtitle: '', body: this.t.nothingNear, note: '' })
    }
    // The same pager as the other pages
    const note = answerContents({ pictogram: null, title: '', subtitle: '', body: '', note: '' }, { index: this.nav.position, count: this.positionCount() }).note
    const shown = JSON.stringify([position, places, note])
    if (shown === this.radarShown) return
    // A list of another length sits elsewhere, to stay level with the centre: drawn anew
    const onScreen = this.radarShown !== '' && Math.min(places.length, RADAR_MAX) === this.radarCount
    this.radarShown = shown
    this.radarCount = Math.min(places.length, RADAR_MAX)
    const pngs = radarPngs(position, places)
    const page = radarPage([pngs.then((p) => p[0]), pngs.then((p) => p[1])], this.t.nearby, radarList(places), note)
    if (!onScreen) {
      await this.show(page)
      // The next answer page is built anew: the Radar shares none of its containers
      this.shownAnswer = null
    } else {
      // Already there: the texts are written again, and only the half of the drawing that changed
      // is sent, the slow part
      await this.upgrade(RADAR.list.id, RADAR.list.name, radarList(places))
      await this.upgrade(RADAR.note.id, RADAR.note.name, note)
      const drawn = await pngs
      for (const [i, image] of page.images.entries()) {
        if (!samePng(drawn[i], this.radarSent[i])) this.sendImage(image, this.generation)
      }
    }
    this.radarSent = await pngs
  }

  /** Every search of the favorite, one after the other, gathered in pages */
  private async refreshRecap(generation: number): Promise<void> {
    const favorite = this.currentFavorite()
    if (!favorite) return
    await this.timetable
    const groups: Row[][] = []
    const warnings: Warning[] = []
    let timed = false
    for (const command of favorite.commands) {
      const response = await this.runCore(commandArgs(command))
      if (response.type === 'departures' || response.type === 'stop_departures') {
        timed = true
        warnings.push(...response.warnings)
      }
      groups.push(recapLines(response, command, this.t))
    }
    if (generation !== this.generation || this.nav.view !== 'answer') return
    this.recap = recapPages(groups)
    // The departures' legend, only when there are departures: V'Lille has none
    this.recapNote = timed ? timesNote(warnings, this.t) : ''
    this.nav.position = Math.min(this.nav.position, this.recap.length - 1)
    await this.render(this.recapAnswer())
  }

  private recapAnswer(): Answer {
    const favorite = this.currentFavorite()
    return {
      pictogram: favorite ? favoritePictogram(favorite) : null,
      title: favorite?.name ?? '',
      subtitle: '',
      body: this.recap[this.nav.position] ?? '',
      note: this.recapNote,
    }
  }

  /** Shows [answer]; the page is rebuilt only when its layout changes */
  private async render(answer: Answer): Promise<void> {
    const position: PagePosition = {
      index: this.nav.position,
      count: this.positionCount(),
      after: this.nearbyGoesOn(),
    }
    if (this.shownAnswer && sameAnswerLayout(this.shownAnswer, answer)) {
      const c = answerContents(answer, position)
      await this.upgrade(ANSWER.title.id, ANSWER.title.name, c.title)
      await this.upgrade(ANSWER.body.id, ANSWER.body.name, c.body)
      await this.upgrade(ANSWER.note.id, ANSWER.note.name, c.note)
    } else {
      await this.show(answerPage(answer, position))
    }
    this.shownAnswer = answer
  }

  private async runCore(args: string[]): Promise<ChtiResponse> {
    const run = await this.core.run(args)
    return parseResponse(run.value.out || run.value.err)
  }

  /** The next departures of [line] at [stop]; none when they cannot be read */
  private async lineDepartures(stop: NearbyStop, line: Line): Promise<Direction[]> {
    const response = await this.runCore(lineStopArgs(line, stop.name)).catch(() => null)
    if (response?.type !== 'departures') return []
    // Two stops of the same name: the directions of both
    const directions = response.stops.flatMap((s) => s.directions)
    return directions.filter((d, i) => directions.findIndex((o) => o.headsign === d.headsign) === i)
  }

  private async movePosition(step: number): Promise<void> {
    if (this.nav.source === 'nearby' && !this.onRadar()) {
      if (step > 0 && this.nearbyReading) {
        this.swipeAhead = true
        return
      }
      // Every page of a kind, then the next kind
      if (step > 0 ? this.nearbyGoesOn() : this.nav.nearbyPage > 0) {
        this.nav.nearbyPage += step
        return this.turnNearbyPage()
      }
    }
    const next = this.nav.position + step
    if (next < 0 || next >= this.positionCount()) return
    this.nav.position = next
    if (this.nav.source === 'nearby') {
      // Back to the previous kind: at its last page, the one left to come here
      const pages = step < 0 && !this.onRadar() ? this.nearbyPages[this.nearbyMode()] : undefined
      this.nav.nearbyPage = pages ? pages.starts.length - 1 : 0
    }
    // A favorite's pages are all there already: only the text changes
    if (this.nav.source === 'favorite' && this.recap.length > 0) return this.render(this.recapAnswer())
    await this.openAnswer()
  }

  /** Back from an answer: to the browsed search's list, or home */
  private async leaveAnswer(): Promise<void> {
    if (this.nav.source === 'search') return this.showSearch()
    await this.showHome()
  }

  private stopRefresh() {
    clearInterval(this.refreshTimer)
    this.refreshTimer = undefined
  }

  // Gestures -------------------------------------------------------------------------------

  private async onEvent(event: EvenHubEvent): Promise<void> {
    const scroll = event.textEvent?.eventType
    const listType = event.listEvent ? (event.listEvent.eventType ?? OsEventTypeList.CLICK_EVENT) : undefined
    const sys = event.sysEvent ? (event.sysEvent.eventType ?? OsEventTypeList.CLICK_EVENT) : undefined
    const step =
      scroll === OsEventTypeList.SCROLL_TOP_EVENT ? -1 : scroll === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : 0
    const doubleTap = sys === OsEventTypeList.DOUBLE_CLICK_EVENT || listType === OsEventTypeList.DOUBLE_CLICK_EVENT

    if (sys === OsEventTypeList.FOREGROUND_EXIT_EVENT) return this.stopRefresh()
    if (sys === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
      if (this.nav.view === 'answer') await this.openAnswer()
      return
    }

    switch (this.nav.view) {
      case 'home':
        if (step) return this.moveSelection(step)
        if (sys === OsEventTypeList.CLICK_EVENT) return this.openSelection()
        // Double tap on the root page: the host asks before closing the app
        if (doubleTap) await this.bridge.shutDownPageContainer(1)
        return
      case 'search':
        if (doubleTap) return this.searchBack()
        if (listType === OsEventTypeList.CLICK_EVENT) {
          return this.chooseSearchEntry(event.listEvent?.currentSelectItemIndex ?? 0)
        }
        return
      case 'answer':
        if (step) return this.movePosition(step)
        if (sys === OsEventTypeList.CLICK_EVENT) {
          // A tap on the Radar asks where the phone is now, and what is around
          if (this.onRadar()) {
            this.lastPositionAt = 0
            this.radarData = null
            this.radarShown = ''
          }
          return this.refresh(this.generation)
        }
        if (doubleTap) return this.leaveAnswer()
        return
      case 'message':
        if (doubleTap || sys === OsEventTypeList.CLICK_EVENT) return this.showHome()
    }
  }
}
