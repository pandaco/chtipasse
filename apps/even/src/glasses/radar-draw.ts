// Draws the Radar: light strokes on black (black is off on the glasses), cut in two images, the
// tallest an image container may be. The pictograms of the list beside it are drawn in the same
// images, in a column on their left: two images in all, the fewest the glasses have to hold.
// Sending the images to the glasses is what takes time, so they are kept light: three levels
// only, which the glasses' compression packs well.
import type { Pictogram } from '../favorites.ts'
import type { Position } from './nearby.ts'
import { drawings, PICTOGRAM_SIZE } from './pictograms.ts'
import { offset, pixel, RADAR_MAX, RADAR_RINGS, radarReach, shortCounts, type RadarPlace } from './radar.ts'

/** The images: two of 288 × 144 */
export const RADAR_SIZE = 288
export const RADAR_HALF = RADAR_SIZE / 2

/** The images on the right of the screen, the list on the left, under its title line */
export const IMAGES_LEFT = 576 - RADAR_SIZE
export const LIST_HEAD = 30
const LIST_LINE = 27

/** The top of a list of [count] lines, its middle level with the Radar's centre */
export const listTop = (count: number): number =>
  Math.max(LIST_HEAD, Math.round(RADAR_HALF - (count * LIST_LINE) / 2))

/** The column of the list's pictograms, then the drawing */
const COLUMN = 24
const DRAWING = RADAR_SIZE - COLUMN
/** Room kept at the edge for a pictogram drawn on the outer ring */
const MARGIN = 14
const ICON = 22
const GREY = '#555'

const pictogramOf: Record<RadarPlace['kind'], Pictogram> = { bus: 'bus', tram: 'tram', metro: 'metro', velo: 'bike' }

interface Point {
  x: number
  y: number
}

/** PNG bytes of the images' top and bottom halves: the drawing, and the pictograms of the list */
export async function radarPngs(center: Position, places: RadarPlace[]): Promise<[number[], number[]]> {
  const canvas = document.createElement('canvas')
  canvas.width = RADAR_SIZE
  canvas.height = RADAR_SIZE
  const g = canvas.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE)
  const mid: Point = { x: COLUMN + DRAWING / 2, y: RADAR_SIZE / 2 }
  const radius = DRAWING / 2 - MARGIN
  const reach = radarReach(places)
  const inside = (b: Box) => b.x >= COLUMN && b.x + b.w <= RADAR_SIZE && b.y >= 0 && b.y + b.h <= RADAR_SIZE

  // Rings, dim, with their distance
  g.strokeStyle = GREY
  g.lineWidth = 1
  // Few dashes: a third of what a dotted line would have
  g.setLineDash([3, 18])
  const rings = RADAR_RINGS.filter((ring) => ring <= reach).map((ring) => ({ ring, r: (ring / reach) * radius }))
  for (const { r } of rings) {
    g.beginPath()
    g.arc(mid.x, mid.y, r, 0, Math.PI * 2)
    g.stroke()
  }
  g.setLineDash([])

  // You, at the centre: a dot
  g.fillStyle = '#fff'
  g.beginPath()
  g.arc(mid.x, mid.y, 4, 0, Math.PI * 2)
  g.fill()

  // Nearest first; a place beyond the edge, or that would cover one already drawn, is left to
  // the list
  g.font = '13px sans-serif'
  const taken: Box[] = [{ x: mid.x - 5, y: mid.y - 5, w: 10, h: 10 }]
  for (const p of places.filter((near) => near.distance <= reach)) {
    const o = pixel(offset(center, p), DRAWING, MARGIN, reach)
    // Where it is, or pushed a little further out along its way when that spot is taken
    const at = clearOfCentre({ x: o.x + COLUMN, y: o.y + mid.y - DRAWING / 2 }, mid)
    const spot = [0, 12, 24]
      .map((push) => outward(at, mid, push))
      .map(({ x, y }) => ({ x, y, icon: { x: x - ICON / 2 + 2, y: y - ICON / 2 + 2, w: ICON - 4, h: ICON - 4 } }))
      .find(({ icon }) => inside(icon) && !taken.some((b) => overlaps(b, icon)))
    if (!spot) continue
    const { x, y, icon } = spot
    taken.push(icon)
    // A small black disc under the pictogram keeps it readable over the rings
    g.fillStyle = '#000'
    g.beginPath()
    g.arc(x, y, ICON / 2 + 2, 0, Math.PI * 2)
    g.fill()
    drawPictogram(g, p.kind, x - ICON / 2, y - ICON / 2, ICON)
    if (p.kind === 'velo') {
      const label = shortCounts(p)
      const width = g.measureText(label).width
      // Right of the pictogram, else left of it, else not at all
      const right = { x: x + ICON / 2 + 2, y: y - 8, w: width + 2, h: 15 }
      const left = { x: x - ICON / 2 - 4 - width, y: y - 8, w: width + 2, h: 15 }
      const free = [right, left].find((b) => inside(b) && !taken.some((t) => overlaps(t, b)))
      if (!free) continue
      taken.push(free)
      g.fillStyle = '#000'
      g.fillRect(free.x, free.y, free.w, free.h)
      g.fillStyle = '#fff'
      g.fillText(label, free.x + 1, y + 5)
      crisp(g, free, 255)
    }
  }

  // The rings' distances last, each where the ring is free: low on the right first, as a map
  // shows its scale, else around the ring
  g.font = '11px sans-serif'
  for (const { ring, r } of rings) {
    const label = ring >= 1000 ? `${ring / 1000} km` : `${ring} m`
    const w = g.measureText(label).width + 4
    const box = LABEL_ANGLES.map((deg) => {
      const a = (deg * Math.PI) / 180
      return { x: mid.x + r * Math.cos(a) - w / 2, y: mid.y + r * Math.sin(a) - 7, w, h: 14 }
    }).find((b) => inside(b) && !taken.some((t) => overlaps(t, b)))
    if (!box) continue
    taken.push(box)
    // On a black patch that cuts the dashed ring
    g.fillStyle = '#000'
    g.fillRect(box.x, box.y, box.w, box.h)
    g.fillStyle = GREY_TEXT
    g.fillText(label, box.x + 2, box.y + 11)
    crisp(g, box, 0x88)
  }

  // The list's pictograms, level with its lines
  const listed = places.slice(0, RADAR_MAX)
  const top = listTop(listed.length)
  listed.forEach((p, i) => drawPictogram(g, p.kind, 1, top + i * LIST_LINE + 4, ICON - 2))
  levels(g)
  return [await half(canvas, 0), await half(canvas, RADAR_HALF)]
}

/**
 * Every pixel off, grey or full: the soft edges of the strokes, many levels of grey, would make
 * the images heavier to send for no visible gain on the glasses
 */
function levels(g: CanvasRenderingContext2D): void {
  const pixels = g.getImageData(0, 0, g.canvas.width, g.canvas.height)
  const d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + 1]!
    const level = v < 48 ? 0 : v < 160 ? 0x55 : 0xff
    d[i] = level
    d[i + 1] = level
    d[i + 2] = level
  }
  g.putImageData(pixels, 0, 0)
}

/** Where a ring's distance may go, in degrees clockwise from east: the first free one wins */
const LABEL_ANGLES = [45, 30, 60, 15, 75, 0, 90, 135, 120, 150, 105, 165, 180, -45, -30, -60, -15, -75, -135, -120, -150, -105, -165, -90]
const GREY_TEXT = '#888'

/**
 * Letters in [box] made plain: their soft edges, which the glasses would light as fully as the
 * stroke and so thicken into bold, are either the letter's level or off
 */
function crisp(g: CanvasRenderingContext2D, box: Box, level: number, threshold = 0.6): void {
  const x = Math.max(0, Math.floor(box.x))
  const y = Math.max(0, Math.floor(box.y))
  const w = Math.min(g.canvas.width - x, Math.ceil(box.w))
  const h = Math.min(g.canvas.height - y, Math.ceil(box.h))
  if (w <= 0 || h <= 0) return
  const pixels = g.getImageData(x, y, w, h)
  const d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const on = d[i + 1]! >= level * threshold ? level : 0
    d[i] = on
    d[i + 1] = on
    d[i + 2] = on
  }
  g.putImageData(pixels, x, y)
}

/** A place's pictogram, [size] pixels wide, its top left corner at [x], [y] */
function drawPictogram(g: CanvasRenderingContext2D, kind: RadarPlace['kind'], x: number, y: number, size: number): void {
  g.save()
  g.translate(x, y)
  g.scale(size / PICTOGRAM_SIZE, size / PICTOGRAM_SIZE)
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineWidth = 4
  g.lineCap = 'round'
  g.lineJoin = 'round'
  drawings[pictogramOf[kind]](g)
  g.restore()
}

/** Pixels kept between you and a place: a place a few metres away is pushed out along its way */
const CLEAR = 28

function clearOfCentre(at: Point, mid: Point): Point {
  const dx = at.x - mid.x
  const dy = at.y - mid.y
  const d = Math.hypot(dx, dy)
  if (d >= CLEAR) return at
  // Right above you: straight up
  if (d === 0) return { x: mid.x, y: mid.y - CLEAR }
  return { x: mid.x + (dx / d) * CLEAR, y: mid.y + (dy / d) * CLEAR }
}

/** [at] moved [push] pixels further from the centre */
function outward(at: Point, mid: Point, push: number): Point {
  const dx = at.x - mid.x
  const dy = at.y - mid.y
  const d = Math.hypot(dx, dy) || 1
  return { x: at.x + (dx / d) * push, y: at.y + (dy / d) * push }
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

const half = (source: HTMLCanvasElement, top: number) => crop(source, 0, top, RADAR_SIZE, RADAR_HALF)

async function crop(source: HTMLCanvasElement, left: number, top: number, width: number, height: number): Promise<number[]> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(source, left, top, width, height, 0, 0, width, height)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas export failed'))), 'image/png'),
  )
  return Array.from(new Uint8Array(await blob.arrayBuffer()))
}
