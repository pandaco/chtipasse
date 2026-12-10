// The five home pictograms, drawn at their real 40 × 40 size (the glasses font has no emoji).
// Light strokes on black: black is off on the glasses, and the SDK turns the PNG into 4-bit grey.
import type { Pictogram } from '../favorites.ts'

export const PICTOGRAM_SIZE = 40

type Pen = CanvasRenderingContext2D

const line = (g: Pen, points: [number, number][]) => {
  g.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)))
  g.stroke()
}

const ring = (g: Pen, x: number, y: number, r: number) => {
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.stroke()
}

const box = (g: Pen, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.stroke()
}

/** Each pictogram drawn in a 40 × 40 box; the Radar draws them smaller, scaled */
export const drawings: Record<Pictogram, (g: Pen) => void> = {
  bus: (g) => {
    box(g, 6, 4, 28, 27, 5)
    g.fillRect(10, 9, 9, 8)
    g.fillRect(21, 9, 9, 8)
    line(g, [[6, 23], [34, 23]])
    g.fillRect(9, 31, 6, 5)
    g.fillRect(25, 31, 6, 5)
  },
  tram: (g) => {
    line(g, [[14, 3], [26, 3]])
    line(g, [[20, 3], [20, 9]])
    box(g, 9, 9, 22, 23, 4)
    g.fillRect(13, 13, 14, 8)
    line(g, [[13, 32], [9, 37]])
    line(g, [[27, 32], [31, 37]])
  },
  metro: (g) => {
    box(g, 4, 4, 32, 32, 6)
    g.lineWidth = 4
    line(g, [[12, 29], [12, 12], [20, 22], [28, 12], [28, 29]])
  },
  bike: (g) => {
    ring(g, 10, 26, 7)
    ring(g, 30, 26, 7)
    line(g, [[10, 26], [17, 14], [27, 14], [30, 26]])
    line(g, [[17, 14], [21, 26], [27, 14]])
    line(g, [[14, 10], [20, 10]])
    line(g, [[27, 14], [25, 8], [29, 8]])
  },
  dock: (g) => {
    box(g, 12, 3, 16, 11, 2)
    g.fillRect(17, 14, 6, 18)
    g.fillRect(8, 32, 24, 5)
  },
}

const cache = new Map<Pictogram, Promise<number[]>>()

/** Draws every pictogram ahead, so that the first page to show one does not wait for the drawing */
export function preparePictograms(): void {
  for (const pictogram of Object.keys(drawings) as Pictogram[]) void pictogramPng(pictogram)
}

async function render(pictogram: Pictogram): Promise<number[]> {
  return pngOf(await pictogramCanvas(pictogram))
}

async function pictogramCanvas(pictogram: Pictogram): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = PICTOGRAM_SIZE
  canvas.height = PICTOGRAM_SIZE
  const g = canvas.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, PICTOGRAM_SIZE, PICTOGRAM_SIZE)
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineWidth = 3
  g.lineCap = 'round'
  g.lineJoin = 'round'
  drawings[pictogram](g)
  return canvas
}

async function pngOf(canvas: HTMLCanvasElement): Promise<number[]> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas export failed'))), 'image/png'),
  )
  return Array.from(new Uint8Array(await blob.arrayBuffer()))
}

/** PNG bytes of a pictogram, drawn once */
export function pictogramPng(pictogram: Pictogram): Promise<number[]> {
  let png = cache.get(pictogram)
  if (!png) {
    png = render(pictogram)
    cache.set(pictogram, png)
  }
  return png
}

/**
 * A favorite's pictogram on the home page, with a bar on its left when the favorite is selected:
 * moving the selection sends two of these again instead of rebuilding the page, so the others do
 * not blink
 */
export const ROW_ICON = { width: 54, height: 62, left: 14, top: 11 }
const BAR_WIDTH = 4

const rowCache = new Map<string, Promise<number[]>>()

export function rowPictogramPng(pictogram: Pictogram, selected: boolean): Promise<number[]> {
  const key = `${pictogram}:${selected}`
  let png = rowCache.get(key)
  if (!png) {
    png = renderRow(pictogram, selected)
    rowCache.set(key, png)
  }
  return png
}

async function renderRow(pictogram: Pictogram, selected: boolean): Promise<number[]> {
  const canvas = document.createElement('canvas')
  canvas.width = ROW_ICON.width
  canvas.height = ROW_ICON.height
  const g = canvas.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, ROW_ICON.width, ROW_ICON.height)
  g.fillStyle = '#fff'
  if (selected) g.fillRect(0, 0, BAR_WIDTH, ROW_ICON.height)
  g.drawImage(await pictogramCanvas(pictogram), ROW_ICON.left, ROW_ICON.top)
  return pngOf(canvas)
}
