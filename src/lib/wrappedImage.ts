// The last wrapped card as a picture for Instagram stories: 1080 × 1920, words kept clear of
// the right 150 px and the bottom 400 px (where Instagram puts its own buttons).

import type { Wrapped } from './wrapped'
import { num } from './wrapped'

const W = 1080, H = 1920, SIDE = 84
const NIGHT = '#07090c', PAPER = '#f3ece1', SOFT = 'rgba(243, 236, 225, 0.66)', LAMP = '#f1e3cc', CARD = '#141a22'
const FONT = '"Albert Sans", -apple-system, system-ui, sans-serif'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Draws an image to fill the box, cut to fit, like background-size: cover */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s, sh = h / s
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h)
}

function door(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  // The logo: a lit door and its light on the floor (same shapes as DoorMark, 20 × 40 units)
  const u = h / 40
  ctx.fillStyle = LAMP
  ctx.fillRect(x + 5 * u, y, 10 * u, 25 * u)
  ctx.globalAlpha = 0.7
  ctx.fillRect(x + 5 * u, y + 27 * u, 10 * u, 2 * u)
  ctx.fillRect(x + 6 * u, y + 31 * u, 8 * u, 1.6 * u)
  ctx.fillRect(x + 7.2 * u, y + 34.6 * u, 5.6 * u, 1.2 * u)
  ctx.globalAlpha = 1
}

export function wrappedTitle(w: Wrapped): string {
  return w.year ? `My ${w.year} in dreams` : 'My dreams, so far'
}

export async function renderWrappedImage(w: Wrapped): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no_canvas')
  await Promise.all(['300 96px', '400 36px', '500 36px'].map(f => document.fonts?.load(`${f} "Albert Sans"`).catch(() => null)))

  ctx.fillStyle = NIGHT
  ctx.fillRect(0, 0, W, H)

  // Brand line
  door(ctx, SIDE - 10, 132, 64)
  ctx.fillStyle = PAPER
  ctx.font = `400 38px ${FONT}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('Speak with Dreams', SIDE + 30, 182)

  // One door with the picture of what came back most
  const picture = w.themes[0]?.item.picture ?? 'bed'
  const img = await loadImage(`/photos/night/${picture}.jpg`)
  const dx = SIDE, dy = 260, dw = 460, dh = 700
  ctx.fillStyle = CARD
  ctx.fillRect(dx, dy, dw, dh)
  if (img) cover(ctx, img, dx, dy, dw, dh)

  // Beside the door: the dream type
  ctx.fillStyle = SOFT
  ctx.font = `400 34px ${FONT}`
  ctx.fillText('Dream type', dx + dw + 48, dy + dh - 118)
  ctx.fillStyle = LAMP
  ctx.font = `300 46px ${FONT}`
  wrap(ctx, w.dreams >= 3 ? w.personality.name : 'Just starting', dx + dw + 48, dy + dh - 62, 930 - (dx + dw + 48), 54)

  // Headline
  ctx.fillStyle = PAPER
  ctx.font = `300 96px ${FONT}`
  ctx.fillText(wrappedTitle(w), SIDE, 1080)

  // Four numbers, two by two
  const stats: [string, string][] = [
    [num(w.dreams), w.dreams === 1 ? 'dream told' : 'dreams told'],
    [num(w.words), 'words'],
    [num(Math.max(w.bestStreak, w.dreams ? 1 : 0)), w.bestStreak === 1 ? 'night, best run' : 'nights in a row'],
    [w.themes[0]?.item.label ?? `${num(w.nights)}`, w.themes[0] ? 'came back most' : (w.nights === 1 ? 'night' : 'nights')],
  ]
  stats.forEach(([big, small], i) => {
    const x = SIDE + (i % 2) * 440, y = 1230 + Math.floor(i / 2) * 200
    ctx.fillStyle = PAPER
    ctx.font = `300 ${big.length > 9 ? 58 : 84}px ${FONT}`
    ctx.fillText(big, x, y, 400)
    ctx.fillStyle = SOFT
    ctx.font = `400 34px ${FONT}`
    ctx.fillText(small, x, y + 52)
  })

  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('no_image')), 'image/png'))
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  const words = text.split(' ')
  let line = '', row = 0
  const lines: string[] = []
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > max && line) { lines.push(line); line = word } else line = next
  }
  lines.push(line)
  // Bottom-aligned: the last line sits on y
  const top = y - (lines.length - 1) * lh
  for (const l of lines) ctx.fillText(l, x, top + lh * row++)
}
