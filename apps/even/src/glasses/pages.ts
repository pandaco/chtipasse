// Glasses page layouts (576 × 288, 27 px lines). Pure: they describe the containers, the app
// sends them. One full-screen text layer, first and so at the back, catches the gestures.
import type { ImageContainerProperty, ListContainerProperty, TextContainerProperty } from '@evenrealities/even_hub_sdk'
import { favoritePictogram, summaryOf, type Favorite, type Pictogram } from '../favorites.ts'
import type { Answer } from '../format.ts'
import type { Strings } from '../i18n.ts'
import { PICTOGRAM_SIZE, ROW_ICON, rowPictogramPng } from './pictograms.ts'
import { IMAGES_LEFT, LIST_HEAD, listTop, RADAR_HALF, RADAR_SIZE } from './radar-draw.ts'
import type { SearchEntry } from './search.ts'

export const ROWS_PER_PAGE = 3
const SELECTED = '▶'
/** Text brightness (0–4, 4 by default): what recedes is two levels down, the least the glasses show clearly */
const DIM = 2
const ITEM = '▷'

type Text = Partial<TextContainerProperty> & { containerID: number; containerName: string; content: string }
type Image = Partial<ImageContainerProperty> & { containerID: number; containerName: string }
/** A list, its items given as names: the app builds the item container */
type List = Omit<Partial<ListContainerProperty>, 'itemContainer'> & { containerID: number; containerName: string; items: string[] }

/** An image: one of the pictograms, or PNG bytes drawn for the page */
export type PageImage = { container: Image; pictogram: Pictogram } | { container: Image; png: Promise<number[]> }

export interface Page {
  texts: Text[]
  images: PageImage[]
  /** A list catches the gestures itself: a page with one has no event layer */
  lists?: List[]
}

const text = (id: number, name: string, x: number, y: number, width: number, height: number, content: string): Text => ({
  containerID: id,
  containerName: name,
  xPosition: x,
  yPosition: y,
  width,
  height,
  borderWidth: 0,
  borderColor: 0,
  paddingLength: 4,
  content: content || ' ',
})

const image = (id: number, name: string, x: number, y: number): Image => ({
  containerID: id,
  containerName: name,
  xPosition: x,
  yPosition: y,
  width: PICTOGRAM_SIZE,
  height: PICTOGRAM_SIZE,
})

/** The layer that receives taps and swipes: an empty text container may not be blank */
const eventLayer = (): Text => ({ ...text(1, 'events', 0, 0, 576, 288, ' '), paddingLength: 0, isEventCapture: 1 })

// Home -----------------------------------------------------------------------------------

/** Home items: the favorites, then Nearby and Search */
export type HomeItem = { kind: 'favorite'; index: number } | { kind: 'nearby' } | { kind: 'search' }

export function homeItems(favorites: Favorite[]): HomeItem[] {
  return [...favorites.map((_, index) => ({ kind: 'favorite' as const, index })), { kind: 'nearby' }, { kind: 'search' }]
}

/** The page of favorites shown while an item is selected: Nearby and Search stay on the last one */
export function homePageOf(favorites: Favorite[], selected: number): number {
  const lastPage = Math.max(0, Math.ceil(favorites.length / ROWS_PER_PAGE) - 1)
  return selected < favorites.length ? Math.floor(selected / ROWS_PER_PAGE) : lastPage
}

export const HOME = {
  header: { id: 2, name: 'header' },
  pager: { id: 3, name: 'pager' },
  row: (i: number) => ({ id: 4 + i, name: `row${i}` }),
  icon: (i: number) => ({ id: 7 + i, name: `icon${i}` }),
  footer: { id: 10, name: 'footer' },
}

const ROW_TOP = 40
const ROW_PITCH = 64
const rowY = (i: number) => ROW_TOP + i * ROW_PITCH

/** Contents of the home texts that follow the selection: rows and footer */
export function homeContents(favorites: Favorite[], selected: number, t: Strings) {
  const page = homePageOf(favorites, selected)
  const first = page * ROWS_PER_PAGE
  const shown = favorites.slice(first, first + ROWS_PER_PAGE)
  const rows = shown.map((f) => `${f.name}\n${summaryOf(f)}`)
  // The selected favorite has a bar on its left, drawn with its pictogram
  const icons = shown.map((f, i) => ({ pictogram: favoritePictogram(f), selected: first + i === selected }))
  const mark = (index: number) => (index === selected ? SELECTED : ITEM)
  const n = favorites.length
  const footer = `${mark(n)} ${t.nearby}          ${mark(n + 1)} ${t.search}`
  return { page, rows, icons, footer }
}

/** A favorite's pictogram, with its selection bar: the image beside row [i] */
export function homeIcon(i: number, icon: { pictogram: Pictogram; selected: boolean }): PageImage {
  return {
    container: {
      containerID: HOME.icon(i).id,
      containerName: HOME.icon(i).name,
      xPosition: 4,
      yPosition: rowY(i),
      width: ROW_ICON.width,
      height: ROW_ICON.height,
    },
    png: rowPictogramPng(icon.pictogram, icon.selected),
  }
}

export function homePage(favorites: Favorite[], selected: number, t: Strings): Page {
  const { page, rows, icons, footer } = homeContents(favorites, selected, t)
  const pages = Math.max(1, Math.ceil(favorites.length / ROWS_PER_PAGE))
  const texts = [
    eventLayer(),
    text(HOME.header.id, HOME.header.name, 8, 0, 470, 36, t.favorites),
    { ...text(HOME.pager.id, HOME.pager.name, 496, 0, 80, 36, pages > 1 ? `${page + 1}/${pages}` : ''), textColor: DIM },
    ...(rows.length > 0
      ? rows.map((content, i) => text(HOME.row(i).id, HOME.row(i).name, 66, rowY(i), 500, 62, content))
      : [text(HOME.row(0).id, HOME.row(0).name, 16, 40, 560, 62, t.noFavorites)]),
    text(HOME.footer.id, HOME.footer.name, 8, 240, 568, 44, footer),
  ]
  const images = icons.map((icon, i) => homeIcon(i, icon))
  return { texts, images }
}

// Answer ---------------------------------------------------------------------------------

export const ANSWER = {
  icon: { id: 2, name: 'icon' },
  title: { id: 3, name: 'title' },
  body: { id: 4, name: 'body' },
  note: { id: 5, name: 'note' },
}

/** The page shown among the answer's; [after]: another page follows under the same number */
export interface PagePosition {
  index: number
  count: number
  after?: boolean
}

/** Title block next to the pictogram, the body, then the note and the position in the favorite */
export function answerContents(answer: Answer, position: PagePosition | null) {
  const where = position && position.count > 1 ? `${position.index + 1}/${position.count}` : ''
  const arrows = position && position.count > 1 ? `${position.index > 0 ? '▲' : ' '}${position.after || position.index < position.count - 1 ? '▼' : ' '}` : ''
  return {
    title: answer.subtitle ? `${answer.title}\n${answer.subtitle}` : answer.title,
    body: answer.body,
    note: [answer.note, [where, arrows].filter(Boolean).join(' ')].filter(Boolean).join('      '),
  }
}

const ICON_TOP = 10

/** One title line beside a pictogram, centered on it */
const titleAlone = (answer: Answer) => Boolean(answer.pictogram) && !answer.subtitle

/** Whether [b] can replace [a] by changing texts only: same pictogram, same title position */
export function sameAnswerLayout(a: Answer, b: Answer): boolean {
  return a.pictogram === b.pictogram && titleAlone(a) === titleAlone(b)
}

export function answerPage(answer: Answer, position: PagePosition | null): Page {
  const c = answerContents(answer, position)
  const left = answer.pictogram ? 64 : 8
  return {
    texts: [
      eventLayer(),
      // The firmware does not center text vertically: a lone title line is placed level with the
      // pictogram's middle, a title over two lines fills the block beside it
      titleAlone(answer)
        ? text(ANSWER.title.id, ANSWER.title.name, left, ICON_TOP + PICTOGRAM_SIZE / 2 - 18, 576 - left, 36, c.title)
        : text(ANSWER.title.id, ANSWER.title.name, left, 0, 576 - left, 62, c.title),
      // Seven 27 px lines need the whole height: a thinner padding avoids a scroll bar
      { ...text(ANSWER.body.id, ANSWER.body.name, 8, 62, 568, 196, c.body), paddingLength: 2 },
      // The legend and the page number: there when looked for, behind the departures
      { ...text(ANSWER.note.id, ANSWER.note.name, 8, 258, 568, 30, c.note), paddingLength: 1, textColor: DIM },
    ],
    images: answer.pictogram
      ? [{ container: image(ANSWER.icon.id, ANSWER.icon.name, 14, ICON_TOP), pictogram: answer.pictogram }]
      : [],
  }
}

// Radar ----------------------------------------------------------------------------------

export const RADAR = {
  top: { id: 2, name: 'radar-top' },
  bottom: { id: 3, name: 'radar-bottom' },
  title: { id: 4, name: 'radar-title' },
  note: { id: 5, name: 'radar-note' },
  list: { id: 6, name: 'radar-list' },
}

/** A half of the images on the right */
const half = (id: number, name: string, y: number): Image => ({
  containerID: id,
  containerName: name,
  xPosition: IMAGES_LEFT,
  yPosition: y,
  width: RADAR_SIZE,
  height: RADAR_HALF,
})

/** The list, a little off the screen's edge, up to the images */
const LIST_X = 6
const LIST_WIDTH = IMAGES_LEFT - LIST_X

/**
 * The title on top, the list on the left, its middle level with the Radar's centre; the list's
 * pictograms and the drawing on the right, in two halves
 */
export function radarPage(drawing: [Promise<number[]>, Promise<number[]>], title: string, list: string, note: string): Page {
  const top = listTop(list.split('\n').length)
  return {
    texts: [
      eventLayer(),
      { ...text(RADAR.title.id, RADAR.title.name, LIST_X, 0, LIST_WIDTH, LIST_HEAD, title), paddingLength: 1 },
      { ...text(RADAR.list.id, RADAR.list.name, LIST_X, top, LIST_WIDTH, 258 - top, list), paddingLength: 1 },
      { ...text(RADAR.note.id, RADAR.note.name, LIST_X, 258, LIST_WIDTH, 30, note), paddingLength: 1, textColor: DIM },
    ],
    images: [
      { container: half(RADAR.top.id, RADAR.top.name, 0), png: drawing[0] },
      { container: half(RADAR.bottom.id, RADAR.bottom.name, RADAR_HALF), png: drawing[1] },
    ],
  }
}

/** A plain message where an answer goes: loading, failure, not there yet */
export function messagePage(title: string, body = ''): Page {
  return answerPage({ pictogram: null, title, subtitle: '', body, note: '' }, null)
}

// Search ---------------------------------------------------------------------------------

export const SEARCH = {
  title: { id: 2, name: 'step' },
  list: { id: 3, name: 'choices' },
}

/** The step's question above the list of choices; the firmware moves the selection itself */
export function searchPage(title: string, entries: SearchEntry[]): Page {
  return {
    texts: [text(SEARCH.title.id, SEARCH.title.name, 8, 0, 568, 36, title)],
    images: [],
    lists: [
      {
        containerID: SEARCH.list.id,
        containerName: SEARCH.list.name,
        xPosition: 0,
        yPosition: 40,
        width: 576,
        height: 248,
        borderWidth: 0,
        borderColor: 0,
        paddingLength: 4,
        isEventCapture: 1,
        items: entries.map((e) => e.label),
      },
    ],
  }
}
