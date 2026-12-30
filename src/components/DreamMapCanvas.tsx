import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import './DreamMapCanvas.css'
import { linksOf, markLabel, markName, type DreamMap } from '../lib/dreamMap'

/** What the screen can ask of the map */
export interface MapView {
  /** Back to the whole map */
  fit: () => void
  zoom: (by: number) => void
}

interface Props {
  map: DreamMap
  /** Each dream's picture, in the order of map.nodes. Without one the door is plain lamp light. */
  pictures: (string | undefined)[]
  selected: number | null
  onSelect: (index: number | null) => void
  /** How much of the screen is covered at the top and the bottom, in px: the map keeps what matters between them */
  inset: { top: number; bottom: number }
  /** The person moved or zoomed the map away from the whole view (true), or it is whole again (false) */
  onMoved?: (moved: boolean) => void
  label: string
}

interface Cam { x: number; y: number; k: number }
interface Box { x: number; y: number; w: number; h: number }

const TONES = ['--dream-teal', '--dream-rose', '--dream-violet', '--dream-pink']
const loaded = new Map<string, HTMLImageElement | 'failed'>()

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967296
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** "#f1e3cc" → "241, 227, 204", for rgba() */
function rgb(hex: string): string {
  const h = hex.trim().replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full, 16)
  return Number.isNaN(n) ? '243, 236, 225' : `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

/**
 * The dream map itself, drawn on a canvas so pinching, dragging and the slow drift stay smooth with many dreams.
 * Dreams are doors with their picture in them, lines carry what two dreams share, groups have a soft light.
 */
export const DreamMapCanvas = forwardRef<MapView, Props>(function DreamMapCanvas(props, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const now = useRef(props)
  now.current = props
  const api = useRef<MapView>({ fit: () => {}, zoom: () => {} })
  useImperativeHandle(ref, () => ({ fit: () => api.current.fit(), zoom: by => api.current.zoom(by) }), [])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const css = getComputedStyle(canvas)
    const ink = { bg: rgb(css.getPropertyValue('--bg')), tile: rgb(css.getPropertyValue('--bg-elevated')), lamp: rgb(css.getPropertyValue('--lamp')), text: rgb(css.getPropertyValue('--text-primary')), tones: TONES.map(v => rgb(css.getPropertyValue(v))) }
    const font = css.fontFamily

    let w = 0, h = 0, dpr = 1
    let cam: Cam = { x: 0, y: 0, k: 1 }
    let aim: Cam | null = null          // where the camera is gliding to
    let moved = false
    let map: DreamMap | null = null
    let born = 0
    // One slot per dream: how visible, how chosen, and where it is in its slow drift
    let fade: number[] = [], grow: number[] = [], phase: number[][] = [], lit: number[] = [], show: number[] = []
    let chosen: number | null = null
    let near = new Set<number>()
    let mine = new Set<number>()
    let last: { top: number; bottom: number } | null = null
    const spot: { x: number; y: number }[] = []   // where each dream is on the screen right now

    const doorH = (size: number, scattered: boolean) => (scattered ? 104 : 88 + 40 * size)
    const freeMid = (inset: { top: number; bottom: number }) => inset.top + (h - inset.top - inset.bottom) / 2

    function whole(): Cam {
      const { bounds: b } = map!, inset = now.current.inset
      const k = clamp(Math.min((w - 16) / (b.x1 - b.x0), (h - inset.top - inset.bottom - 16) / (b.y1 - b.y0)), 0.05, 1.2)
      return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 - (freeMid(inset) - h / 2) / k, k }
    }
    const limits = () => { const f = whole().k; return { lo: f * 0.6, hi: Math.max(2.8, f * 5) } }
    function keep(c: Cam): Cam {
      const { bounds: b } = map!, { lo, hi } = limits()
      const k = clamp(c.k, lo, hi)
      return { k, x: clamp(c.x, b.x0, b.x1), y: clamp(c.y, b.y0 - (h * 0.35) / k, b.y1 + (h * 0.35) / k) }
    }
    function setMoved(m: boolean) { if (m !== moved) { moved = m; now.current.onMoved?.(m) } }

    api.current = {
      fit: () => { if (map) { aim = whole(); setMoved(false) } },
      zoom: by => { if (map) { aim = keep({ ...(aim ?? cam), k: (aim ?? cam).k * by }); setMoved(true) } },
    }

    function resize() {
      const r = canvas.getBoundingClientRect()
      if (!r.width || !r.height) return
      dpr = Math.min(window.devicePixelRatio || 1, 3)
      w = r.width; h = r.height
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      if (map && !moved && chosen === null) { cam = whole(); aim = null }
    }
    const watch = new ResizeObserver(resize)
    watch.observe(canvas)
    resize()

    function picture(url: string | undefined): HTMLImageElement | 'failed' | 'waiting' | null {
      if (!url) return null
      const have = loaded.get(url)
      if (have) return have
      const img = new Image()
      img.decoding = 'async'
      img.onerror = () => loaded.set(url, 'failed')
      img.src = url
      loaded.set(url, img)
      return img
    }

    function door(x: number, y: number, dw: number, dh: number) {
      const r = Math.max(1.5, dw * 0.07)
      ctx.beginPath()
      if (ctx.roundRect) ctx.roundRect(x - dw / 2, y - dh / 2, dw, dh, r); else ctx.rect(x - dw / 2, y - dh / 2, dw, dh)
    }

    /** Words with a rim of night around them, so a line never runs through a name */
    function words(text: string, x: number, y: number, size: number, colour: string, weight = 400, align: CanvasTextAlign = 'center') {
      ctx.font = `${weight} ${size}px ${font}`
      ctx.textAlign = align
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 5
      ctx.strokeStyle = `rgba(${ink.bg}, ${0.9 * ctx.globalAlpha})`
      ctx.strokeText(text, x, y)
      ctx.fillStyle = colour
      ctx.fillText(text, x, y)
    }

    let frame = 0
    function draw(time: number) {
      frame = requestAnimationFrame(draw)
      const p = now.current
      if (!w || !h) return

      // A new map (another time or feeling): everything arrives again
      if (p.map !== map) {
        map = p.map
        born = time
        fade = map.nodes.map(() => 1); grow = map.nodes.map(() => 0); show = map.nodes.map(() => 0)
        phase = map.nodes.map(n => [hash(n.id + 'a') * 6.28, hash(n.id + 'b') * 6.28, 0.45 + hash(n.id + 'c') * 0.4, 0.45 + hash(n.id + 'd') * 0.4])
        lit = map.links.map(() => 0)
        chosen = null; near = new Set(); mine = new Set()
        cam = whole(); aim = null; last = { ...p.inset }
        setMoved(false)
      }
      const m = map

      // The chosen dream comes to the middle of what is free, big enough to see
      if (p.selected !== chosen || (p.selected !== null && last && (last.top !== p.inset.top || last.bottom !== p.inset.bottom))) {
        if (p.selected !== chosen) {
          chosen = p.selected
          near = new Set(); mine = new Set()
          if (chosen !== null) linksOf(m, chosen).forEach(({ link, other }) => { near.add(other); mine.add(m.links.indexOf(link)) })
        }
        if (chosen !== null && m.nodes[chosen]) {
          const n = m.nodes[chosen]
          const free = h - p.inset.top - p.inset.bottom
          const dh = doorH(n.size, m.scattered)
          // The dreams it is linked to come into view with it, as long as its own door stays big enough to see
          let x0 = n.x, x1 = n.x, y0 = n.y, y1 = n.y
          near.forEach(i => { const o = m.nodes[i]; x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y) })
          const all = Math.min((w - 96) / Math.max(x1 - x0, 1), (free - 150) / Math.max(y1 - y0, 1))
          const { lo, hi } = limits()
          const k = clamp(all, Math.max(lo, 46 / dh), Math.min(hi, 96 / dh))
          // In the middle of them all, but the chosen one never leaves the free part of the screen
          const reachX = Math.max(0, (w / 2 - 60) / k), reachY = Math.max(0, (free / 2 - 84) / k)
          const cx = clamp((x0 + x1) / 2, n.x - reachX, n.x + reachX), cy = clamp((y0 + y1) / 2, n.y - reachY, n.y + reachY)
          aim = keep({ k, x: cx, y: cy - (freeMid(p.inset) - h / 2) / k })
        } else if (!moved) aim = whole()
      } else if (last && (last.top !== p.inset.top || last.bottom !== p.inset.bottom) && !moved) aim = whole()
      last = { ...p.inset }

      if (aim) {
        cam = { x: cam.x + (aim.x - cam.x) * 0.14, y: cam.y + (aim.y - cam.y) * 0.14, k: cam.k + (aim.k - cam.k) * 0.14 }
        if (Math.abs(aim.x - cam.x) * cam.k < 0.3 && Math.abs(aim.y - cam.y) * cam.k < 0.3 && Math.abs(aim.k - cam.k) < 0.001) { cam = aim; aim = null }
      } else if (glide.on) {
        cam = keep({ ...cam, x: cam.x - glide.vx / cam.k, y: cam.y - glide.vy / cam.k })
        glide.vx *= 0.93; glide.vy *= 0.93
        if (Math.hypot(glide.vx, glide.vy) < 0.15) glide.on = false
      }

      const { k } = cam
      const sec = still ? 0 : time / 1000
      const one = chosen !== null
      m.nodes.forEach((n, i) => {
        const [a, b, sa, sb] = phase[i]
        const sway = n.group < 0 ? 9 : 5
        spot[i] = { x: (n.x + Math.sin(sec * sa + a) * sway - cam.x) * k + w / 2, y: (n.y + Math.cos(sec * sb + b) * sway - cam.y) * k + h / 2 }
        fade[i] += ((!one || i === chosen || near.has(i) ? 1 : 0.14) - fade[i]) * 0.14
        grow[i] += ((i === chosen ? 1 : 0) - grow[i]) * 0.16
        show[i] = still ? 1 : clamp((time - born - 120 - Math.min(i, 40) * 28) / 520, 0, 1)
      })
      spot.length = m.nodes.length

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const taken: Box[] = []

      // ── The soft light of each group, in a dream colour ──
      const home = one ? m.nodes[chosen!]?.group : -1
      m.groups.forEach((g, gi) => {
        if (g.members.length < 2) return
        const cx = g.members.reduce((s, i) => s + spot[i].x, 0) / g.members.length
        const cy = g.members.reduce((s, i) => s + spot[i].y, 0) / g.members.length
        const r = g.r * 1.2 * k
        if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) return
        const tone = ink.tones[g.tone]
        const here = (one ? (gi === home ? 1 : 0.3) : 1) * show[g.members[0]]
        const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
        light.addColorStop(0, `rgba(${tone}, ${0.26 * here})`)
        light.addColorStop(0.55, `rgba(${tone}, ${0.11 * here})`)
        light.addColorStop(1, `rgba(${tone}, 0)`)
        ctx.fillStyle = light
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
      })

      // ── Lines ──
      const curve = (l: (typeof m.links)[number]) => {
        const a = spot[l.a], b = spot[l.b]
        const bend = (hash(l.id) - 0.5) * 0.22
        return { a, b, cx: (a.x + b.x) / 2 - (b.y - a.y) * bend, cy: (a.y + b.y) / 2 + (b.x - a.x) * bend }
      }
      const on = (c: ReturnType<typeof curve>, t: number) => ({
        x: (1 - t) * (1 - t) * c.a.x + 2 * (1 - t) * t * c.cx + t * t * c.b.x,
        y: (1 - t) * (1 - t) * c.a.y + 2 * (1 - t) * t * c.cy + t * t * c.b.y,
      })
      ctx.lineCap = 'round'
      // A full map keeps its lines fainter, so the doors and the light of each group still lead
      const crowd = m.nodes.length > 40 ? 0.6 : m.nodes.length > 24 ? 0.8 : 1
      m.links.forEach((l, i) => {
        lit[i] += ((one && mine.has(i) ? 1 : 0) - lit[i]) * 0.16
        const quiet = one ? 0.035 : l.quiet ? 0 : (l.shared.length > 1 ? 0.3 : 0.17) * crowd
        const alpha = Math.max(quiet * (1 - lit[i]), 0) * Math.min(show[l.a], show[l.b])
        if (alpha < 0.01 && lit[i] < 0.01) return
        const c = curve(l)
        ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.quadraticCurveTo(c.cx, c.cy, c.b.x, c.b.y)
        if (alpha >= 0.01) { ctx.strokeStyle = `rgba(${ink.text}, ${alpha})`; ctx.lineWidth = 1; ctx.stroke() }
        if (lit[i] >= 0.01) { ctx.strokeStyle = `rgba(${ink.lamp}, ${0.78 * lit[i]})`; ctx.lineWidth = 1.5; ctx.stroke() }
      })

      // ── Stars: dreams that share nothing yet ──
      const starR = clamp(3.4 * Math.sqrt(k), 2, 4.5)
      if (!m.scattered) m.nodes.forEach((n, i) => {
        if (n.group >= 0) return
        const s = spot[i]
        if (s.x < -20 || s.x > w + 20 || s.y < -20 || s.y > h + 20) return
        const twinkle = still ? 0.42 : 0.34 + 0.16 * Math.sin(sec * 0.9 + phase[i][0] * 3)
        const alpha = (twinkle + 0.5 * grow[i]) * fade[i] * show[i]
        ctx.beginPath(); ctx.arc(s.x, s.y, starR * (1 + 0.9 * grow[i]), 0, 6.2832)
        ctx.fillStyle = `rgba(${ink.lamp}, ${alpha})`; ctx.fill()
        if (grow[i] > 0.02) { ctx.beginPath(); ctx.arc(s.x, s.y, starR * 3.4 * grow[i], 0, 6.2832); ctx.strokeStyle = `rgba(${ink.lamp}, ${0.5 * grow[i]})`; ctx.lineWidth = 1; ctx.stroke() }
      })

      // ── Doors: every dream with its picture in it. The chosen one last, on top. ──
      const order = m.nodes.map((_, i) => i).filter(i => m.scattered || m.nodes[i].group >= 0).sort((a, b) => grow[a] - grow[b] || fade[a] - fade[b])
      for (const i of order) {
        const n = m.nodes[i], s = spot[i]
        const scale = (1 + 0.2 * grow[i]) * (0.86 + 0.14 * show[i])
        const dh = Math.max(doorH(n.size, m.scattered) * k, 15) * scale, dw = dh * 0.8
        if (s.x + dw < 0 || s.x - dw > w || s.y + dh < 0 || s.y - dh > h) continue
        const alpha = fade[i] * show[i]
        if (alpha < 0.01) continue
        // Light on the floor under the chosen door
        if (grow[i] > 0.02) {
          const floor = ctx.createLinearGradient(0, s.y + dh / 2, 0, s.y + dh / 2 + dh * 0.42)
          floor.addColorStop(0, `rgba(${ink.lamp}, ${0.36 * grow[i]})`); floor.addColorStop(1, `rgba(${ink.lamp}, 0)`)
          ctx.fillStyle = floor
          ctx.beginPath(); ctx.moveTo(s.x - dw / 2, s.y + dh / 2); ctx.lineTo(s.x + dw / 2, s.y + dh / 2); ctx.lineTo(s.x + dw * 1.05, s.y + dh / 2 + dh * 0.42); ctx.lineTo(s.x - dw * 1.05, s.y + dh / 2 + dh * 0.42); ctx.closePath(); ctx.fill()
        }
        ctx.globalAlpha = alpha
        const img = picture(p.pictures[i])
        door(s.x, s.y, dw, dh)
        if (img instanceof HTMLImageElement && img.complete && img.naturalWidth) {
          ctx.save(); ctx.clip()
          // Fill the door, cut what doesn't fit
          const fit = Math.max(dw / img.naturalWidth, dh / img.naturalHeight)
          const iw = img.naturalWidth * fit, ih = img.naturalHeight * fit
          ctx.drawImage(img, s.x - iw / 2, s.y - ih / 2, iw, ih)
          ctx.restore()
        } else {
          // No picture: a plain lit door. Still loading: a dark one.
          ctx.fillStyle = img === null || img === 'failed' ? `rgba(${ink.lamp}, 0.92)` : `rgb(${ink.tile})`
          ctx.fill()
        }
        door(s.x, s.y, dw, dh)
        const edge = Math.max(grow[i], one && near.has(i) ? 0.55 : 0)
        ctx.strokeStyle = edge > 0.02 ? `rgba(${ink.lamp}, ${0.25 + 0.75 * edge})` : `rgba(${ink.text}, 0.16)`
        ctx.lineWidth = 1 + 0.6 * grow[i]
        ctx.stroke()
        if (n.dream.lucid && dh > 22) { ctx.beginPath(); ctx.arc(s.x, s.y - dh / 2 - 6, 2.2, 0, 6.2832); ctx.fillStyle = `rgb(${ink.lamp})`; ctx.fill() }
        ctx.globalAlpha = 1
        taken.push({ x: s.x - dw / 2 - 2, y: s.y - dh / 2 - 2, w: dw + 4, h: dh + 4 })
      }

      // ── The chosen dream's name, and only its name ──
      if (one && m.nodes[chosen!]) {
        const n = m.nodes[chosen!], s = spot[chosen!]
        const star = n.group < 0 && !m.scattered
        const dh = star ? starR * 7 : Math.max(doorH(n.size, m.scattered) * k, 15) * 1.2
        const name = n.dream.title.length > 28 ? n.dream.title.slice(0, 26).trimEnd() + '…' : n.dream.title
        ctx.globalAlpha = grow[chosen!]
        ctx.font = `500 14px ${font}`
        const tw = ctx.measureText(name).width
        const x = clamp(s.x, tw / 2 + 12, w - tw / 2 - 12), y = s.y + dh / 2 + (star ? 12 : dh * 0.42 + 8)
        words(name, x, y, 14, `rgb(${ink.text})`, 500)
        ctx.globalAlpha = 1
        taken.push({ x: x - tw / 2 - 4, y: y - 10, w: tw + 8, h: 20 })
      }

      // ── What each lit line shares, written on the line ──
      if (one) {
        const said = new Map<string, number>()
        for (const { link } of linksOf(m, chosen!)) {
          const i = m.links.indexOf(link)
          if (lit[i] < 0.5) continue
          const name = markName(link.mark)
          if ((said.get(name) ?? 0) >= 3) continue   // the same word on every line says nothing new
          const c = curve(link)
          ctx.font = `500 12px ${font}`
          const tw = ctx.measureText(name).width + 16
          // Nearer the other dream, where the lines have spread out
          const from = link.a === chosen ? 1 : -1
          for (const t of [0.5 + 0.12 * from, 0.5 + 0.26 * from, 0.5 - 0.06 * from]) {
            const at = on(c, t)
            const box = { x: at.x - tw / 2, y: at.y - 11, w: tw, h: 22 }
            if (box.x < 4 || box.x + box.w > w - 4 || box.y < p.inset.top || box.y + box.h > h - p.inset.bottom + 8 || taken.some(o => hits(o, box))) continue
            ctx.globalAlpha = lit[i]
            ctx.beginPath()
            if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 11); else ctx.rect(box.x, box.y, box.w, box.h)
            ctx.fillStyle = `rgba(${ink.tile}, 0.94)`; ctx.fill()
            ctx.strokeStyle = `rgba(${ink.lamp}, 0.3)`; ctx.lineWidth = 1; ctx.stroke()
            ctx.font = `500 12px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
            ctx.fillStyle = `rgb(${ink.lamp})`; ctx.fillText(name, at.x, at.y + 0.5)
            ctx.globalAlpha = 1
            taken.push(box); said.set(name, (said.get(name) ?? 0) + 1)
            break
          }
        }
      }

      // ── The name of each group, next to its colour ──
      m.groups.forEach((g, gi) => {
        if (g.members.length < 2 || g.r * k < 34) return
        const top = Math.min(...g.members.map(i => spot[i].y - (doorH(m.nodes[i].size, false) * k) / 2))
        const cx = g.members.reduce((s, i) => s + spot[i].x, 0) / g.members.length
        const name = markLabel(g.mark)
        ctx.font = `500 13px ${font}`
        const tw = ctx.measureText(name).width + 14
        const box = { x: clamp(cx - tw / 2, 8, w - tw - 8), y: top - 30, w: tw, h: 20 }
        if (box.y < p.inset.top - 6 || box.y > h - p.inset.bottom || taken.some(o => hits(o, box))) return
        ctx.globalAlpha = (one ? (gi === home ? 0.9 : 0.3) : 0.9) * show[g.members[0]]
        ctx.beginPath(); ctx.arc(box.x + 4, box.y + 10, 3.5, 0, 6.2832); ctx.fillStyle = `rgb(${ink.tones[g.tone]})`; ctx.fill()
        words(name, box.x + 14, box.y + 10.5, 13, `rgba(${ink.text}, 0.82)`, 500, 'left')
        ctx.globalAlpha = 1
        taken.push(box)
      })

      // ── On the quiet map a line says its name when it is not the group's own, and there is room ──
      if (!one) {
        let n = 0
        const room = m.nodes.length > 40 ? 0 : m.nodes.length > 24 ? 6 : 14
        for (const l of m.links) {
          if (n >= room) break
          if (l.quiet) continue
          const ga = m.nodes[l.a].group, gb = m.nodes[l.b].group
          if (ga === gb && ga >= 0 && m.groups[ga].mark.key === l.mark.key && m.groups[ga].members.length > 2) continue
          const c = curve(l)
          if (Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) < 84) continue
          const name = markName(l.mark)
          ctx.font = `400 12px ${font}`
          const tw = ctx.measureText(name).width + 10
          const at = on(c, 0.5)
          const box = { x: at.x - tw / 2, y: at.y - 9, w: tw, h: 18 }
          if (box.x < 4 || box.x + box.w > w - 4 || box.y < p.inset.top || box.y + box.h > h - p.inset.bottom || taken.some(o => hits(o, box))) continue
          ctx.globalAlpha = Math.min(show[l.a], show[l.b])
          words(name, at.x, at.y, 12, `rgba(${ink.text}, 0.62)`)
          ctx.globalAlpha = 1
          taken.push(box); n++
        }
      }
    }

    // ── Fingers: one drags, two pinch, a tap chooses ──
    const touch = new Map<number, { x: number; y: number }>()
    const glide = { on: false, vx: 0, vy: 0 }
    let tap: { x: number; y: number; at: number; far: boolean } | null = null
    let lastTap = { x: 0, y: 0, at: 0 }
    const where = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }

    function zoomAt(x: number, y: number, by: number) {
      const { lo, hi } = limits()
      const k = clamp(cam.k * by, lo, hi)
      const wx = cam.x + (x - w / 2) / cam.k, wy = cam.y + (y - h / 2) / cam.k
      cam = keep({ k, x: wx - (x - w / 2) / k, y: wy - (y - h / 2) / k })
    }

    function under(x: number, y: number): number | null {
      if (!map) return null
      let best: number | null = null, gap = Infinity
      map.nodes.forEach((n, i) => {
        const s = spot[i]
        if (!s) return
        const star = n.group < 0 && !map!.scattered
        const dh = star ? 0 : Math.max(doorH(n.size, map!.scattered) * cam.k, 15)
        const rx = Math.max(dh * 0.4, 22) + 4, ry = Math.max(dh / 2, 22) + 4
        const dx = Math.abs(x - s.x), dy = Math.abs(y - s.y)
        if (dx > rx || dy > ry) return
        const d = Math.hypot(dx, dy)
        if (d < gap) { gap = d; best = i }
      })
      return best
    }

    function down(e: PointerEvent) {
      if (!map) return
      canvas.setPointerCapture?.(e.pointerId)
      const at = where(e)
      touch.set(e.pointerId, at)
      aim = null; glide.on = false; glide.vx = glide.vy = 0
      tap = touch.size === 1 ? { ...at, at: performance.now(), far: false } : null
    }
    function move(e: PointerEvent) {
      const before = touch.get(e.pointerId)
      const at = where(e)
      if (!before || !map) { if (e.pointerType === 'mouse') canvas.style.cursor = under(at.x, at.y) !== null ? 'pointer' : 'grab'; return }
      if (touch.size === 1) {
        if (tap && Math.hypot(at.x - tap.x, at.y - tap.y) > 8) tap.far = true
        if (!tap || tap.far) {
          cam = keep({ ...cam, x: cam.x - (at.x - before.x) / cam.k, y: cam.y - (at.y - before.y) / cam.k })
          glide.vx = glide.vx * 0.4 + (at.x - before.x) * 0.6; glide.vy = glide.vy * 0.4 + (at.y - before.y) * 0.6
          setMoved(true)
        }
      } else if (touch.size === 2) {
        const other = [...touch.entries()].find(([id]) => id !== e.pointerId)![1]
        const d0 = Math.hypot(before.x - other.x, before.y - other.y), d1 = Math.hypot(at.x - other.x, at.y - other.y)
        const m0 = { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 }, m1 = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 }
        if (d0 > 8) zoomAt(m0.x, m0.y, d1 / d0)
        cam = keep({ ...cam, x: cam.x - (m1.x - m0.x) / cam.k, y: cam.y - (m1.y - m0.y) / cam.k })
        setMoved(true)
      }
      touch.set(e.pointerId, at)
    }
    function up(e: PointerEvent) {
      if (!touch.has(e.pointerId)) return
      touch.delete(e.pointerId)
      const at = where(e)
      if (tap && !tap.far && e.type === 'pointerup' && performance.now() - tap.at < 600) {
        const hit = under(at.x, at.y)
        const again = performance.now() - lastTap.at < 320 && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < 28
        lastTap = { ...at, at: performance.now() }
        if (hit !== null) now.current.onSelect(hit === now.current.selected ? null : hit)
        else if (now.current.selected !== null) now.current.onSelect(null)
        else if (again) { const { lo, hi } = limits(); aim = keep({ k: clamp(cam.k * 1.7, lo, hi), x: cam.x + (at.x - w / 2) / cam.k * 0.6, y: cam.y + (at.y - h / 2) / cam.k * 0.6 }); setMoved(true); lastTap.at = 0 }
      } else if (touch.size === 0 && tap?.far && Math.hypot(glide.vx, glide.vy) > 1.5 && !still) glide.on = true
      if (touch.size === 1) glide.vx = glide.vy = 0
      tap = null
    }
    function wheel(e: WheelEvent) {
      if (!map) return
      e.preventDefault()
      aim = null; glide.on = false
      const at = where(e)
      zoomAt(at.x, at.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)))
      setMoved(true)
    }
    const stop = (e: Event) => e.preventDefault()

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })
    // Safari's own pinch would zoom the whole page instead of the map
    canvas.addEventListener('gesturestart', stop)
    canvas.addEventListener('gesturechange', stop)
    // For the app's own checks: where a dream is on the screen
    ;(canvas as HTMLCanvasElement & { pointOf?: (i: number) => { x: number; y: number } | null }).pointOf = i => {
      const r = canvas.getBoundingClientRect(), s = spot[i]
      return s ? { x: r.left + s.x, y: r.top + s.y } : null
    }

    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('gesturestart', stop)
      canvas.removeEventListener('gesturechange', stop)
    }
  }, [])

  return <canvas ref={canvasRef} className="dmap" role="img" aria-label={props.label} />
})
