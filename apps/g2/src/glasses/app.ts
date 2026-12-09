// Glasses navigation: home list → answer (refreshed every 30 s) → back with a double tap.
// Swipes move the home selection, or go to the next search of a favorite.
import {
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  OsEventTypeList,
  RebuildPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk'
import type { CoreClient } from '../core/client.ts'
import { parseResponse } from '../core/responses.ts'
import { commandArgs, type Favorite } from '../favorites.ts'
import { formatAnswer, type Answer } from '../format.ts'
import type { Strings } from '../i18n.ts'
import {
  ANSWER,
  answerContents,
  answerPage,
  HOME,
  homeContents,
  homeItems,
  homePage,
  messagePage,
  type Page,
} from './pages.ts'
import { pictogramPng } from './pictograms.ts'

export const REFRESH_MS = 30_000

/** What survives the phone going to the background */
export interface Navigation {
  view: 'home' | 'answer' | 'message'
  selected: number
  favorite: number
  search: number
}

export class GlassesApp {
  private nav: Navigation = { view: 'home', selected: 0, favorite: 0, search: 0 }
  private started = false
  /** Bumped on every page change, so late answers and images of a left page are dropped */
  private generation = 0
  private shownAnswer: Answer | null = null
  private refreshTimer: ReturnType<typeof setInterval> | undefined
  private imageQueue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly bridge: EvenAppBridge,
    private readonly core: CoreClient,
    private readonly timetable: Promise<unknown>,
    private readonly favorites: () => Favorite[],
    private readonly t: Strings,
  ) {}

  get navigation(): Navigation {
    return { ...this.nav }
  }

  /** Shows the saved place, or home; gestures are listened to from here */
  async start(restored?: Partial<Navigation>): Promise<void> {
    this.nav = { ...this.nav, ...restored }
    this.bridge.onEvenHubEvent((event) => void this.onEvent(event))
    if (this.nav.view === 'answer' && this.favorites()[this.nav.favorite]) await this.openAnswer()
    else await this.showHome()
  }

  /** Favorites edited on the phone: the home shows them, an answer whose favorite is gone goes home */
  async favoritesChanged(): Promise<void> {
    if (this.nav.view === 'home') await this.showHome()
    else if (this.nav.view === 'answer' && !this.favorites()[this.nav.favorite]) await this.showHome()
  }

  // Pages ----------------------------------------------------------------------------------

  private async show(page: Page): Promise<number> {
    const generation = ++this.generation
    const layout = {
      containerTotalNum: page.texts.length + page.images.length,
      // Each container needs its own stacking order: the event layer stays at the back
      textObject: page.texts.map((text, z) => new TextContainerProperty({ ...text, zOrderIndex: z })),
      imageObject: page.images.map(
        (i, z) => new ImageContainerProperty({ ...i.container, zOrderIndex: page.texts.length + z }),
      ),
    }
    if (this.started) await this.bridge.rebuildPageContainer(new RebuildPageContainer(layout))
    else {
      await this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer(layout))
      this.started = true
    }
    for (const { container, pictogram } of page.images) {
      // One image at a time (SDK rule), and none for a page already left
      this.imageQueue = this.imageQueue.then(async () => {
        if (generation !== this.generation) return
        const imageData = await pictogramPng(pictogram)
        await this.bridge.updateImageRawData(new ImageRawDataUpdate({ ...container, imageData }))
      })
    }
    return generation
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
    const after = homeContents(favorites, next, this.t)
    // Moving the frame needs a rebuild; between Nearby and Search only the footer marks change
    if (after.page !== before.page || after.framed !== before.framed) return this.showHome()
    await this.upgrade(HOME.footer.id, HOME.footer.name, after.footer)
  }

  private async openSelection(): Promise<void> {
    const item = homeItems(this.favorites())[this.nav.selected]
    if (item?.kind === 'favorite') {
      this.nav.favorite = item.index
      this.nav.search = 0
      await this.openAnswer()
    } else if (item) {
      this.nav.view = 'message'
      await this.show(messagePage(item.kind === 'nearby' ? this.t.nearby : this.t.search, this.t.comingSoon))
    }
  }

  // Answer ---------------------------------------------------------------------------------

  private currentFavorite(): Favorite | undefined {
    return this.favorites()[this.nav.favorite]
  }

  private async openAnswer(): Promise<void> {
    this.stopRefresh()
    this.nav.view = 'answer'
    this.shownAnswer = null
    const generation = await this.show(messagePage(this.currentFavorite()?.name ?? '', this.t.loadingTimetable))
    await this.refresh(generation)
    this.refreshTimer = setInterval(() => void this.refresh(this.generation), REFRESH_MS)
  }

  /** Runs the current search again; the page is rebuilt only when its layout changes */
  private async refresh(generation: number): Promise<void> {
    const favorite = this.currentFavorite()
    const command = favorite?.commands[this.nav.search]
    if (!favorite || !command) return
    let answer: Answer
    try {
      await this.timetable
      const run = await this.core.run(commandArgs(command))
      answer = formatAnswer(parseResponse(run.value.out || run.value.err), this.t)
    } catch (error) {
      answer = { pictogram: null, title: this.t.loadingFailed, subtitle: '', body: String(error), note: '' }
    }
    if (generation !== this.generation || this.nav.view !== 'answer') return
    const position = { index: this.nav.search, count: favorite.commands.length }
    if (this.shownAnswer && this.shownAnswer.pictogram === answer.pictogram) {
      const c = answerContents(answer, position)
      await this.upgrade(ANSWER.title.id, ANSWER.title.name, c.title)
      await this.upgrade(ANSWER.body.id, ANSWER.body.name, c.body)
      await this.upgrade(ANSWER.note.id, ANSWER.note.name, c.note)
    } else {
      await this.show(answerPage(answer, position))
    }
    this.shownAnswer = answer
  }

  private async moveSearch(step: number): Promise<void> {
    const count = this.currentFavorite()?.commands.length ?? 0
    const next = this.nav.search + step
    if (next < 0 || next >= count) return
    this.nav.search = next
    await this.openAnswer()
  }

  private stopRefresh() {
    clearInterval(this.refreshTimer)
    this.refreshTimer = undefined
  }

  // Gestures -------------------------------------------------------------------------------

  private async onEvent(event: EvenHubEvent): Promise<void> {
    const scroll = event.textEvent?.eventType
    const sys = event.sysEvent ? (event.sysEvent.eventType ?? OsEventTypeList.CLICK_EVENT) : undefined
    const step =
      scroll === OsEventTypeList.SCROLL_TOP_EVENT ? -1 : scroll === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : 0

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
        if (sys === OsEventTypeList.DOUBLE_CLICK_EVENT) await this.bridge.shutDownPageContainer(1)
        return
      case 'answer':
        if (step) return this.moveSearch(step)
        if (sys === OsEventTypeList.CLICK_EVENT) return this.refresh(this.generation)
        if (sys === OsEventTypeList.DOUBLE_CLICK_EVENT) return this.showHome()
        return
      case 'message':
        if (sys === OsEventTypeList.DOUBLE_CLICK_EVENT || sys === OsEventTypeList.CLICK_EVENT) return this.showHome()
    }
  }
}
