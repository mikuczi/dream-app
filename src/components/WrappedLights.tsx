import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { DOOR_LOGO_DOOR as DOOR, DOOR_LOGO_MOTION, doorLogoWater } from './doorLogoShape'
import { aim, lightsAt, step, type Light, type Spot } from '../lib/wrappedLights'

export interface WrappedLightsHandle {
  /** The lights go to the places this card keeps for them (`data-light`) */
  goTo: (card: HTMLElement) => void
}

/** From the foot of the door to the last slice of water, in the logo's own units */
const WATER_DEPTH = 23

/** Where the card's places are, without the fade or shift that is on it right now */
function spotsIn(card: HTMLElement): Spot[] {
  return [...card.querySelectorAll<HTMLElement>('[data-light]')].map(el => {
    let x = 0, y = 0
    for (let e: HTMLElement | null = el; e && e !== card.offsetParent; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop }
    const d = el.dataset
    return { x, y, w: el.offsetWidth, h: el.offsetHeight, glow: Number(d.glow ?? 1), water: Number(d.water ?? 0), deep: parseFloat(getComputedStyle(el).marginBottom) || 0, round: Number(d.round ?? 2), picture: d.picture || undefined }
  })
}

/** The picture fills the door, cut to fit, and comes very slowly closer */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, l: Light) {
  const zoom = 1 + 0.07 * Math.min(1, l.age / 9)
  const s = Math.max(l.w / img.naturalWidth, l.h / img.naturalHeight) * zoom
  const w = l.w / s, h = l.h / s
  ctx.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, l.x, l.y, l.w, l.h)
}

/** Draws the lit shapes of Dreams wrapped and of the welcome behind the words (lib/wrappedLights.ts moves them). */
export const WrappedLights = forwardRef<WrappedLightsHandle, { pictures: string[] }>(function WrappedLights({ pictures }, handle) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const lights = useRef<Light[] | null>(null)
  const card = useRef<HTMLElement | null>(null)
  const images = useRef(new Map<string, HTMLImageElement>())
  const reduce = useRef(window.matchMedia('(prefers-reduced-motion: reduce)'))

  const read = (now: boolean) => {
    if (!card.current) return
    const spots = spotsIn(card.current)
    if (!spots.length) return
    if (!lights.current) lights.current = lightsAt(spots)
    aim(lights.current, spots, now)
  }
  useImperativeHandle(handle, () => ({ goTo: el => { card.current = el; read(reduce.current.matches) } }))

  // Fetched as soon as it opens, so a picture is there when its door is
  useEffect(() => {
    for (const url of pictures) {
      if (images.current.has(url)) continue
      const img = new Image()
      img.src = url
      images.current.set(url, img)
    }
  }, [pictures])

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext('2d')!
    const css = getComputedStyle(el), lamp = css.getPropertyValue('--lamp').trim(), night = css.getPropertyValue('--bg').trim()
    let dpr = 1, raf = 0, last = 0
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      el.width = Math.round(el.clientWidth * dpr); el.height = Math.round(el.clientHeight * dpr)
      if (lights.current) read(true)
    }
    const watch = new ResizeObserver(size)
    watch.observe(el)
    // Words change size when the font arrives, and the places move with them
    void document.fonts?.ready.then(() => read(reduce.current.matches))

    const has = (url: string) => (images.current.get(url)?.naturalWidth ?? 0) > 0
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw)
      const s = Math.min((t - (last || t)) / 1000, 0.05)
      last = t
      const all = lights.current
      if (!all) return
      step(all, s, has)
      const calm = reduce.current.matches
      const loop = DOOR_LOGO_MOTION.dur * 1000
      const water = doorLogoWater(calm ? 0 : (t % loop) / loop).map(d => new Path2D(d))

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight)
      // Back to front, so the first light is always the one in front
      for (let i = all.length - 1; i >= 0; i--) {
        const l = all[i]
        if (l.glow < 0.005 || l.w < 0.5 || l.h < 0.5) continue
        const shape = new Path2D()
        shape.roundRect(l.x, l.y, l.w, l.h, Math.max(0, Math.min(l.round, l.w / 2, l.h / 2)))
        const seen = Math.max(0, ...l.pictures.values())
        ctx.globalAlpha = Math.min(1, l.glow * 4)
        ctx.fillStyle = night
        ctx.fill(shape)
        ctx.fillStyle = lamp
        if (seen < 1) { ctx.globalAlpha = l.glow; ctx.fill(shape) }
        if (l.pictures.size) {
          ctx.save()
          ctx.clip(shape)
          for (const [url, a] of l.pictures) {
            const img = images.current.get(url)
            if (!img?.naturalWidth || a <= 0) continue
            ctx.globalAlpha = a * l.glow
            cover(ctx, img, l)
          }
          ctx.restore()
        }
        // The same three slices of water as under the logo
        if (l.water > 0.01) {
          // Under a wide picture the water lies flatter, so it stays inside the room the card keeps for it
          const k = l.w / DOOR.w, down = l.deep > 1 ? Math.min(k, l.deep / WATER_DEPTH) : k
          ctx.save()
          ctx.globalAlpha = l.glow * l.water
          ctx.translate(l.x - DOOR.x * k, l.y + l.h - (DOOR.y + DOOR.h) * down)
          ctx.scale(k, down)
          water.forEach(p => ctx.fill(p))
          ctx.restore()
        }
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); watch.disconnect() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={canvas} className="wrapped-lights" aria-hidden="true" />
})

/** A headline said word by word */
export function Said({ children }: { children: string }) {
  return (
    <h1 aria-label={children}>
      {children.split(' ').map((word, i) => <span key={i} aria-hidden="true" style={{ animationDelay: `calc(var(--after) + ${(0.45 + i * 0.11).toFixed(2)}s)` }}>{word} </span>)}
    </h1>
  )
}

/** A place for a light. The lights themselves are drawn by WrappedLights. */
export function Spot({ glow, water, round, picture, style }: { glow?: number; water?: number; round?: number; picture?: string; style?: React.CSSProperties }) {
  return <i data-light="" data-glow={glow} data-water={water} data-round={round} data-picture={picture} style={style} />
}
