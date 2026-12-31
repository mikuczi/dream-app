import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import './DreamMapSpace.css'
import { linksOf, markLabel, type DreamMap } from '../lib/dreamMap'
import { LENS, hook, REACH_X, REACH_Y, STRANDS, buildSpace, lensOf, lineThrough, onScreen, placeOf, times, viewOf, type Eye, type M4, type Space } from '../lib/mapSpace'
import { CARD_FS, CARD_VS, DUST_FS, DUST_VS, LINE_FS, LINE_VS, MASK_FS, NIGHT_FS, NIGHT_VS, program, type Program } from '../lib/mapGl'
import { locale, plural, t } from '../lib/i18n'
import type { MapView } from './DreamMapCanvas'

interface Props {
  map: DreamMap
  /** Each dream's picture, in the order of map.nodes. Without one the card is plain lamp light. */
  pictures: (string | undefined)[]
  selected: number | null
  onSelect: (index: number | null) => void
  /** The theme whose thread is lit */
  theme: string | null
  onTheme: (key: string) => void
  /** How much of the screen is covered at the top and the bottom, in px */
  inset: { top: number; bottom: number }
  onMoved?: (moved: boolean) => void
  /** Which dream the eye stands at while travelling */
  onHere?: (index: number) => void
  /** This device can't draw it. `lost`: it could until now, so starting again may help */
  onFail: (lost: boolean) => void
  label: string
}

const TONES = ['--dream-teal', '--dream-rose', '--dream-violet', '--dream-pink', '--lamp']
const PIC_W = 256, PIC_H = 320, KEEP_PICTURES = 60
const PAD = 26
const RING = 72, RING_X = REACH_X * 2, RING_Y = REACH_Y * 1.95

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const smooth = (lo: number, hi: number, v: number) => { const x = clamp((v - lo) / (hi - lo), 0, 1); return x * x * (3 - 2 * x) }
function rgb(hex: string): [number, number, number] {
  const h = hex.trim().replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return Number.isNaN(n) ? [0.95, 0.92, 0.88] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

interface Picture { tex: WebGLTexture | null; seen: number; since: number }

/**
 * The dream map as a space. Time runs away from you: the newest dream stands in front, sharp, and older ones float
 * back until they are only light behind frosted glass. A thread runs through every dream with the same theme.
 * One finger up or down travels through time, sideways goes round. Tap a dream or a theme.
 */
export const DreamMapSpace = forwardRef<MapView, Props>(function DreamMapSpace(props, ref) {
  const space = useMemo(() => buildSpace(props.map), [props.map])
  const strands = useMemo(() => space.threads.filter(x => x.strand), [space])
  const holder = useRef<HTMLDivElement>(null)
  const names = useRef<(HTMLButtonElement | null)[]>([])
  const dates = useRef<(HTMLSpanElement | null)[]>([])
  const now = useRef({ ...props, space, strands })
  now.current = { ...props, space, strands }
  const api = useRef<MapView>({ fit: () => {}, zoom: () => {} })
  useImperativeHandle(ref, () => ({ fit: () => api.current.fit(), zoom: by => api.current.zoom(by) }), [])

  useEffect(() => {
    const box = holder.current!
    const canvas = document.createElement('canvas')
    canvas.className = 'dspace-canvas'
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', now.current.label)
    box.prepend(canvas)
    const found = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' })
    let gone = false
    const fail = (why: unknown, lost = false) => { if (!gone) { console.warn('[map] can not draw the space:', why); now.current.onFail(lost) } }
    if (!found) { fail('no WebGL2'); return () => { gone = true; canvas.remove() } }
    const gl: WebGL2RenderingContext = found

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const css = getComputedStyle(box)
    const ink = { bg: rgb(css.getPropertyValue('--bg')), lamp: rgb(css.getPropertyValue('--lamp')), text: rgb(css.getPropertyValue('--text-primary')), tones: TONES.map(v => rgb(css.getPropertyValue(v))) }

    let card: Program, mask: Program, line: Program, dust: Program, night: Program
    try {
      card = program(gl, CARD_VS, CARD_FS, ['a']); mask = program(gl, CARD_VS, MASK_FS, ['a'])
      line = program(gl, LINE_VS, LINE_FS, ['a_at', 'a_next']); dust = program(gl, DUST_VS, DUST_FS, ['a']); night = program(gl, NIGHT_VS, NIGHT_FS, ['a'])
    } catch (err) { fail(err); return () => { gone = true; canvas.remove() } }

    // ── Shapes ────────────────────────────────────────────────
    const shape = (data: Float32Array, sizes: number[]) => {
      const vao = gl.createVertexArray()!, buf = gl.createBuffer()!
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      const all = sizes.reduce((a, b) => a + b, 0) * 4
      let at = 0
      sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all, at); at += n * 4 })
      gl.bindVertexArray(null)
      return { vao, buf }
    }
    const quad = shape(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2])
    const motes = shape(new Float32Array(Array.from({ length: 170 }, () => {
      const a = Math.random() * 6.283, r = 60 + Math.random() * 420
      return [Math.cos(a) * r, Math.sin(a) * r * 1.2, -Math.random() * 3000, Math.random()]
    }).flat()), [4])

    /** A line as a ribbon: every point twice, one for each side */
    function ribbon(points: number[][]) {
      const data: number[] = []
      let along = 0
      points.forEach((p, i) => {
        if (i) along += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1], p[2] - points[i - 1][2])
        const q = points[i + 1] ?? p.map((v, k) => v * 2 - points[i - 1][k])
        for (const side of [-1, 1]) data.push(p[0], p[1], p[2], along, q[0], q[1], q[2], side)
      })
      return { ...shape(new Float32Array(data), [4, 4]), count: points.length * 2, end: along }
    }
    const ring = ribbon(Array.from({ length: RING + 1 }, (_, i) => [Math.cos((i / RING) * 6.28319) * RING_X, Math.sin((i / RING) * 6.28319) * RING_Y, 0]))
    let lines: ReturnType<typeof ribbon>[] = []
    const drop = (l: { vao: WebGLVertexArrayObject; buf: WebGLBuffer }) => { gl.deleteVertexArray(l.vao); gl.deleteBuffer(l.buf) }

    // ── Pictures ──────────────────────────────────────────────
    const pictures = new Map<string, Picture>()
    const sheet = document.createElement('canvas')
    sheet.width = PIC_W; sheet.height = PIC_H
    const pen = sheet.getContext('2d')!
    const blank = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, blank)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([22, 28, 36, 255]))
    function picture(url: string, time: number): Picture {
      const have = pictures.get(url)
      if (have) { have.seen = time; return have }
      const fresh: Picture = { tex: null, seen: time, since: -1 }
      pictures.set(url, fresh)
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.decoding = 'async'
      img.onload = () => {
        if (gone || gl.isContextLost()) return
        // Fill the card, cut what doesn't fit
        const fit = Math.max(PIC_W / img.naturalWidth, PIC_H / img.naturalHeight), iw = img.naturalWidth * fit, ih = img.naturalHeight * fit
        pen.drawImage(img, (PIC_W - iw) / 2, (PIC_H - ih) / 2, iw, ih)
        try {
          const tex = gl.createTexture()!
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
          gl.generateMipmap(gl.TEXTURE_2D)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
          fresh.tex = tex
          fresh.since = performance.now()
        } catch (err) { console.warn('[map] a picture stays plain:', (err as Error).message) }
        // The ones not looked at for longest make room
        if (pictures.size > KEEP_PICTURES) {
          const old = [...pictures.entries()].filter(([, p]) => p.tex).sort((a, b) => a[1].seen - b[1].seen)[0]
          if (old && old[1].seen < performance.now() - 2000) { gl.deleteTexture(old[1].tex); pictures.delete(old[0]) }
        }
      }
      img.src = url
      return fresh
    }

    // ── The eye ───────────────────────────────────────────────
    let w = 0, h = 0, dpr = 0
    let eye: Eye = { x: 0, y: 0, z: 0, away: 1000, yaw: 0, pitch: 0 }
    let aim: Eye | null = null
    let sp: Space | null = null
    let born = 0, before = 0, moved = false, here = -1
    let chosen: number | null = null, theme: string | null = null
    let near = new Set<number>()
    let lastInset = ''
    let fade: number[] = [], lit: number[] = [], glow: number[] = []
    let spots: { x: number; y: number; far: number; hw: number; hh: number; a: number }[] = []

    const free = () => { const { top, bottom } = now.current.inset; return Math.max(h - top - bottom, 180) }
    const middle = () => now.current.inset.top + free() / 2 - h / 2
    function whole(): Eye {
      const wide = Math.max((2 * REACH_X + 150) / Math.min(w - 12, 560), (2 * REACH_Y + 176) / free())
      const lone = now.current.map.nodes.length === 1
      return { x: 0, y: 0, z: -sp!.gap * 0.5, away: LENS * clamp(lone ? wide * 0.7 : wide, 0.5, 2) + sp!.gap * 0.5, yaw: lone ? 0 : -0.26, pitch: 0.045 }
    }
    const keep = (e: Eye): Eye => {
      const f = whole()
      return { ...e, z: clamp(e.z, sp!.back - sp!.gap * 0.3, f.z), away: clamp(e.away, f.away * 0.5, f.away * 1.7), yaw: clamp(e.yaw, -1.2, 1.2), pitch: clamp(e.pitch, -0.35, 0.35) }
    }
    const setMoved = (m: boolean) => { if (m !== moved) { moved = m; now.current.onMoved?.(m) } }
    api.current = {
      fit: () => { if (sp) { aim = whole(); setMoved(false) } },
      zoom: by => { if (sp) { aim = keep({ ...(aim ?? eye), away: (aim ?? eye).away / by }); setMoved(true) } },
    }

    function resize() {
      const r = box.getBoundingClientRect()
      if (!r.width || !r.height) return
      dpr = dpr && w === r.width ? dpr : Math.min(window.devicePixelRatio || 1, 2)
      w = r.width; h = r.height
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      if (sp && !moved && chosen === null) { eye = whole(); aim = null }
    }
    const watch = new ResizeObserver(resize)
    watch.observe(box)
    resize()

    /** The chosen dream, large and in the middle of what is free */
    function to(i: number): Eye {
      const c = sp!.cards[i]
      const tall = clamp(free() * 0.6, 120, 250)
      return { x: c.x, y: c.y, z: c.z, away: (LENS * c.h) / tall, yaw: -c.turn * 0.4 - 0.1, pitch: 0.05 }
    }

    let frame = 0, lazy = 0, slow = 0
    function draw(time: number) {
      frame = requestAnimationFrame(draw)
      const p = now.current
      if (!w || !h || gl.isContextLost()) return
      const g = gl

      if (p.space !== sp) {   // another time or feeling: everything arrives again
        sp = p.space
        lines.forEach(drop)
        lines = sp.threads.map(th => ribbon(lineThrough(th.dreams.map(i => hook(sp!.cards[i])))))
        const n = sp.cards.length
        fade = Array(n).fill(1); lit = Array(n).fill(0); glow = sp.threads.map(() => 0); spots = []
        chosen = null; theme = null; near = new Set(); here = -1
        born = time
        eye = { ...whole(), away: whole().away * (still ? 1 : 1.18), yaw: still ? -0.26 : -0.02 }
        aim = whole()
        setMoved(false)
        lastInset = ''
      }
      const dt = Math.min(time - before, 60)
      // Nothing under the finger and nothing on its way: every other frame is enough
      const busy = touch.size > 0 || aim !== null || glide.on || time - born < 2600
      if (!busy && (lazy = 1 - lazy)) return
      if (busy && time - born > 1200 && before) {
        slow += dt > 30 ? 1 : -0.5
        if (slow > 24 && dpr > 1.2) { dpr = Math.max(1.2, dpr * 0.8); slow = 0; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) }
        slow = Math.max(slow, 0)
      }
      before = time

      const insetNow = `${p.inset.top}:${p.inset.bottom}`
      if (p.selected !== chosen || p.theme !== theme || (insetNow !== lastInset && (chosen !== null || !moved))) {
        const was = chosen
        chosen = p.selected; theme = p.theme
        near = new Set()
        if (chosen !== null) { linksOf(p.map, chosen).forEach(l => near.add(l.other)); aim = to(chosen) }
        else if (theme !== null) {
          const th = sp.threads.find(x => x.mark.key === theme)
          th?.dreams.forEach(i => near.add(i))
          if (!moved || was !== null) { const f = whole(); aim = { ...f, z: th ? Math.min(sp.cards[th.dreams[0]].z - sp.gap * 0.5, f.z) : f.z, yaw: -0.42 } }
        } else if (was !== null && moved) aim = keep({ ...whole(), z: eye.z })
        else if (!moved) aim = whole()
        lastInset = insetNow
      }

      const ease = still ? 1 : 1 - Math.exp(-dt / 170)
      if (aim) {
        for (const k of ['x', 'y', 'z', 'away', 'yaw', 'pitch'] as const) eye[k] += (aim[k] - eye[k]) * ease
        if (Math.abs(aim.z - eye.z) < 0.4 && Math.abs(aim.away - eye.away) < 0.4 && Math.abs(aim.yaw - eye.yaw) < 0.001 && Math.abs(aim.x - eye.x) < 0.2) { eye = { ...aim }; aim = null }
      } else if (glide.on) {
        eye = keep({ ...eye, z: eye.z + glide.vz * dt, yaw: eye.yaw + glide.vyaw * dt })
        const slow = Math.exp(-dt / 330)
        glide.vz *= slow; glide.vyaw *= slow
        if (Math.abs(glide.vz) < 0.02 && Math.abs(glide.vyaw) < 0.00004) glide.on = false
      }

      const sec = still ? 0 : time / 1000
      const drift: Eye = { ...eye, yaw: eye.yaw + Math.sin(sec * 0.21) * 0.035, pitch: eye.pitch + Math.sin(sec * 0.17 + 1) * 0.018 }
      const view = viewOf(drift), all = times(lensOf(w, h, middle()), view)
      const mid = eye.away
      const arrive = still ? 1 : smooth(500, 1700, time - born)
      const one = chosen !== null || theme !== null

      if (moved || chosen !== null) {
        const at = clamp(Math.round(-eye.z / sp.gap), 0, sp.cards.length - 1)
        if (at !== here) { here = at; p.onHere?.(at) }
      }

      // ── Where each card is, how soft and how clear ──
      const cards = sp.cards.map((c, i) => {
        const show = still ? 1 : smooth(0, 1, (time - born - 60 - Math.min(i, 16) * 55) / 900)
        const bob = still ? 0 : Math.sin(sec * 0.5 + i * 1.7) * 3
        const x = c.x, y = c.y + bob, z = c.z - (1 - show) * 620
        const s = onScreen(all, w, h, x, y, z)
        const mine = i === chosen || near.has(i)
        fade[i] += ((!one || mine ? 1 : 0.2) - fade[i]) * Math.min(ease * 1.6, 1)
        lit[i] += ((i === chosen ? 1 : 0) - lit[i]) * Math.min(ease * 1.6, 1)
        const off = 1 - mid / Math.max(s.far, 1)
        let blur = off > 0 ? Math.max(0, off * 15 - 1.1) : Math.max(0, -off * 24 - 1.4)
        blur = blur * (one && mine ? 0.45 : 1) + (1 - fade[i]) * 5 + (1 - show) * 10
        const a = show * smooth(mid * 0.5, mid * 0.84, s.far) * (1 - 0.94 * smooth(mid * 1.9, mid * 4.6, s.far)) * (0.35 + 0.65 * fade[i]) * (c.loose ? 0.8 : 1)
        const scale = (LENS / Math.max(s.far, 1)) * (1 + 0.04 * lit[i])
        spots[i] = { x: s.x, y: s.y, far: s.far, hw: (c.w / 2) * scale, hh: (c.h / 2) * scale, a }
        return { i, c, x, y, z, far: s.far, blur, a, fog: smooth(mid * 1.3, mid * 4.4, s.far) * 0.5 + (1 - fade[i]) * 0.45, scale: 1 + 0.04 * lit[i] }
      }).filter(k => k.a > 0.012 && k.far > 80 && spots[k.i].x + spots[k.i].hw * 1.4 > 0 && spots[k.i].x - spots[k.i].hw * 1.4 < w && spots[k.i].y + spots[k.i].hh * 1.4 > 0 && spots[k.i].y - spots[k.i].hh * 1.4 < h)
        .sort((a, b) => b.far - a.far)

      g.viewport(0, 0, canvas.width, canvas.height)
      g.depthMask(true)
      g.clearColor(ink.bg[0], ink.bg[1], ink.bg[2], 1)
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
      g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE)

      // ── Night, with the light of each strand ──
      const at = new Float32Array(18), tone = new Float32Array(18)
      p.strands.slice(0, STRANDS).forEach((th, k) => {
        const seen = th.dreams.filter(i => spots[i].far > mid * 0.6).slice(0, 3)
        const from = seen.length ? seen : th.dreams.slice(-1)
        const x = from.reduce((s, i) => s + spots[i].x, 0) / from.length, y = from.reduce((s, i) => s + spots[i].y, 0) / from.length
        const on = !one ? 1 : (chosen !== null ? th.dreams.includes(chosen) : theme === th.mark.key) ? 1.5 : 0.25
        at.set([(x / w) * 2 - 1, 1 - (y / h) * 2, 0.17 * on * smooth(0, 1, (time - born) / 1400)], k * 3)
        tone.set(ink.tones[th.tone], k * 3)
      })
      g.disable(g.BLEND); g.depthMask(false)
      night.use()
      g.uniform3fv(night.at('u_bg'), ink.bg); g.uniform3fv(night.at('u_at'), at); g.uniform3fv(night.at('u_tone'), tone)
      g.uniform2f(night.at('u_shape'), Math.max(w / 393, 1), h / Math.max(w, 393) * Math.max(w / 393, 1))
      g.bindVertexArray(quad.vao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)

      // ── Cards, the furthest first ──
      card.use()
      const u = card.at
      g.uniform3fv(u('u_bg'), ink.bg); g.uniform3fv(u('u_lamp'), ink.lamp); g.uniform3fv(u('u_ink'), ink.text); g.uniform1i(u('u_pic'), 0)
      g.activeTexture(g.TEXTURE0)
      const hung = sp.cards.map((_, i) => p.space.threads.filter(th => th.strand && th.dreams.includes(i)).map(th => th.tone)[0] ?? -1)
      const placed: { m: M4; c: (typeof cards)[number] }[] = []
      for (const k of cards) {
        const place = placeOf(k.x, k.y, k.z, k.c.turn * (1 - 0.5 * lit[k.i]) + (still ? 0 : Math.sin(sec * 0.37 + k.i) * 0.035), k.c.tilt, k.scale)
        const m = times(all, place)
        // The way to the eye, seen from the card
        const toEye = [Math.sin(-drift.yaw) * eye.away + eye.x - k.x, Math.sin(drift.pitch) * eye.away + eye.y - k.y, Math.cos(drift.yaw) * eye.away + eye.z - k.z]
        const len = Math.hypot(...toEye) || 1
        const lx = (toEye[0] * place[0] + toEye[1] * place[1] + toEye[2] * place[2]) / len, ly = (toEye[0] * place[4] + toEye[1] * place[5] + toEye[2] * place[6]) / len
        const url = p.pictures[k.i]
        const pic = url && k.a > 0.03 ? picture(url, performance.now()) : null
        const has = !url ? 0 : 1
        const got = pic?.tex ? smooth(0, 1, (performance.now() - pic.since) / 500) : 0
        g.uniformMatrix4fv(u('u_m'), false, m)
        g.uniform2f(u('u_half'), k.c.w / 2, k.c.h / 2); g.uniform1f(u('u_pad'), PAD + k.blur)
        g.uniform2f(u('u_look'), clamp(lx, -0.8, 0.8), clamp(ly, -0.8, 0.8))
        g.uniform1f(u('u_blur'), k.blur + (has ? (1 - got) * 4 : 0)); g.uniform1f(u('u_alpha'), k.a); g.uniform1f(u('u_fog'), k.fog)
        g.uniform1f(u('u_has'), has); g.uniform1f(u('u_lit'), lit[k.i]); g.uniform1f(u('u_lucid'), p.map.nodes[k.i].dream.lucid ? 1 : 0)
        g.uniform3fv(u('u_tone'), hung[k.i] < 0 ? ink.text : ink.tones[hung[k.i]]); g.uniform1f(u('u_knot'), hung[k.i] < 0 ? 0 : arrive * (0.35 + 0.65 * fade[k.i]))
        g.bindTexture(g.TEXTURE_2D, pic?.tex ?? blank)
        g.bindVertexArray(quad.vao)
        g.uniform1f(u('u_back'), 1); g.uniform1f(u('u_z'), -11); g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
        g.uniform1f(u('u_back'), 0); g.uniform1f(u('u_z'), 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
        placed.push({ m, c: k })
      }

      // ── The cards once more, only as depth, so a thread goes behind them ──
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.colorMask(false, false, false, false)
      mask.use()
      for (const { m, c } of placed) {
        if (c.a < 0.25) continue
        g.uniformMatrix4fv(mask.at('u_m'), false, m); g.uniform2f(mask.at('u_half'), c.c.w / 2, c.c.h / 2)
        // Nothing crosses the face of the chosen dream, not even a thread in front of it
        if (lit[c.i] > 0.5) g.depthRange(0, 0); else g.depthRange(0, 1)
        g.uniform1f(mask.at('u_pad'), 0); g.uniform1f(mask.at('u_z'), 0)
        g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
      }
      g.depthRange(0, 1); g.colorMask(true, true, true, true); g.depthMask(false)

      // ── Threads, rings and dust add their light ──
      g.blendFunc(g.ONE, g.ONE)
      line.use()
      const l = line.at
      g.uniformMatrix4fv(l('u_m'), false, all); g.uniform2f(l('u_screen'), w, h); g.uniform1f(l('u_focus'), mid); g.uniform1f(l('u_time'), sec); g.uniform1f(l('u_near'), mid * 0.3)
      sp.threads.forEach((th, k) => {
        const mine = chosen !== null ? th.dreams.includes(chosen) : th.mark.key === theme
        const want = one ? (mine ? 1.25 : th.strand ? 0.1 : 0) : th.strand ? 0.72 : 0
        glow[k] += (want - glow[k]) * Math.min(ease * 1.4, 1)
        if (glow[k] < 0.01) return
        g.uniform3fv(l('u_colour'), ink.tones[th.tone]); g.uniform1f(l('u_alpha'), glow[k] * arrive); g.uniform1f(l('u_flow'), 1); g.uniform1f(l('u_end'), lines[k].end); g.uniform1f(l('u_wide'), mine ? 4.2 : 3.2)
        g.bindVertexArray(lines[k].vao); g.drawArrays(g.TRIANGLE_STRIP, 0, lines[k].count)
      })
      g.uniform1f(l('u_flow'), 0); g.uniform3fv(l('u_colour'), ink.text); g.uniform1f(l('u_wide'), 1.1)
      sp.rings.forEach(r => {
        const far = onScreen(all, w, h, 0, 0, r.z).far
        if (far < mid * 0.5 || far > mid * 4) return
        g.uniformMatrix4fv(l('u_m'), false, times(all, placeOf(0, 0, r.z, 0, 0, 1)))
        g.uniform1f(l('u_alpha'), (one ? 0.1 : 0.26) * arrive)
        g.bindVertexArray(ring.vao); g.drawArrays(g.TRIANGLE_STRIP, 0, ring.count)
      })
      dust.use()
      g.uniformMatrix4fv(dust.at('u_m'), false, all); g.uniform1f(dust.at('u_z'), eye.z); g.uniform1f(dust.at('u_dpr'), dpr); g.uniform1f(dust.at('u_focus'), mid); g.uniform1f(dust.at('u_time'), sec); g.uniform3fv(dust.at('u_lamp'), ink.lamp)
      g.bindVertexArray(motes.vao); g.drawArrays(g.POINTS, 0, 170)
      g.bindVertexArray(null)

      words(all, mid, arrive)
    }

    const shown: number[] = []
    /** The names of the strands and the months stand in the same space, as words on glass over the picture */
    function words(all: M4, mid: number, arrive: number) {
      const p = now.current
      const taken: { x: number; y: number; w: number }[] = []
      const top = p.inset.top + 6, low = h - p.inset.bottom - 40
      p.strands.forEach((th, k) => {
        const el = names.current[k]
        if (!el) return
        // Over the nearest dream of the strand that is clear to see
        const i = th.dreams.find(d => spots[d] && spots[d].far > mid * 0.74 && spots[d].a > 0.3)
        const quiet = chosen !== null || theme !== null
        const s = i === undefined ? null : spots[i]
        let a = s ? smooth(mid * 2.7, mid * 1.5, s.far) * arrive * (quiet ? 0 : 1) : 0
        if (s && a > 0.02) {
          const wide = el.offsetWidth || 90
          const x = clamp(s.x - wide / 2, 10, w - wide - 10)
          let y = clamp(s.y - s.hh - 50, top, low)
          for (let turn = 0; turn < 6; turn++) { const hit = taken.find(o => Math.abs(o.y - y) < 38 && x < o.x + o.w + 6 && o.x < x + wide + 6); if (!hit) break; y = hit.y + 40 }
          if (y > low) a = 0
          taken.push({ x, y, w: wide })
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
        }
        el.style.opacity = a.toFixed(2)
        el.style.visibility = a < 0.05 ? 'hidden' : 'visible'
      })
      sp!.rings.forEach((r, k) => {
        const el = dates.current[k]
        if (!el) return
        const s = onScreen(all, w, h, 0, -RING_Y, r.z)
        const a = chosen !== null ? 0 : smooth(mid * 0.7, mid * 0.95, s.far) * smooth(mid * 2.9, mid * 1.5, s.far) * arrive * 0.8
        const y = s.y - 9
        const over = spots.some(c => c && c.a > 0.2 && Math.abs(c.x - s.x) < c.hw + 34 && Math.abs(c.y - s.y) < c.hh + 10)
        shown[k] = (shown[k] ?? 0) + ((over || y > low + 34 || y < top ? 0 : a) - (shown[k] ?? 0)) * 0.15
        el.style.opacity = shown[k].toFixed(2)
        if (a > 0.02) el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateX(-50%) scale(${clamp((mid / s.far) * 1.15, 0.7, 1).toFixed(3)})`
      })
    }

    // ── Fingers ───────────────────────────────────────────────
    const touch = new Map<number, { x: number; y: number }>()
    const glide = { on: false, vz: 0, vyaw: 0 }
    let tap: { x: number; y: number; at: number; far: boolean } | null = null
    let lastMove = 0
    const where = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    function under(x: number, y: number): number | null {
      let best: number | null = null, far = Infinity
      spots.forEach((s, i) => {
        if (!s || s.a < 0.22 || s.far > far) return
        if (Math.abs(x - s.x) < Math.max(s.hw, 20) && Math.abs(y - s.y) < Math.max(s.hh, 22)) { best = i; far = s.far }
      })
      return best
    }
    const travel = (dx: number, dy: number, ms: number) => {
      const f = whole()
      eye = keep({ ...eye, x: eye.x * 0.9, y: eye.y * 0.9, away: eye.away + (Math.max(eye.away, f.away * 0.8) - eye.away) * 0.12, z: eye.z + dy * 2.1, yaw: eye.yaw + dx * 0.0044 })
      const k = 0.55
      glide.vz = glide.vz * (1 - k) + ((dy * 2.1) / Math.max(ms, 8)) * k; glide.vyaw = glide.vyaw * (1 - k) + ((dx * 0.0044) / Math.max(ms, 8)) * k
    }
    function down(e: PointerEvent) {
      if (!sp) return
      canvas.setPointerCapture?.(e.pointerId)
      const at = where(e)
      touch.set(e.pointerId, at)
      if (chosen === null) aim = null
      glide.on = false; glide.vz = glide.vyaw = 0
      lastMove = performance.now()
      tap = touch.size === 1 ? { ...at, at: performance.now(), far: false } : null
    }
    function move(e: PointerEvent) {
      const was = touch.get(e.pointerId), at = where(e)
      if (!was || !sp) { if (e.pointerType === 'mouse') canvas.style.cursor = under(at.x, at.y) !== null ? 'pointer' : 'grab'; return }
      if (touch.size === 1) {
        if (tap && !tap.far && Math.hypot(at.x - tap.x, at.y - tap.y) > 8) { tap.far = true; aim = null }
        if (!tap || tap.far) {
          const t0 = performance.now()
          travel(at.x - was.x, at.y - was.y, t0 - lastMove)
          lastMove = t0
          setMoved(true)
          touch.set(e.pointerId, at)
        }
      } else {
        const other = [...touch.entries()].find(([id]) => id !== e.pointerId)![1]
        const d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(at.x - other.x, at.y - other.y)
        aim = null
        if (d0 > 8 && d1 > 8) eye = keep({ ...eye, away: (eye.away * d0) / d1, yaw: eye.yaw + (at.x - was.x) * 0.002, pitch: eye.pitch + (at.y - was.y) * 0.002 })
        setMoved(true)
        touch.set(e.pointerId, at)
      }
    }
    function up(e: PointerEvent) {
      if (!touch.has(e.pointerId)) return
      touch.delete(e.pointerId)
      const at = where(e)
      if (tap && !tap.far && e.type === 'pointerup' && performance.now() - tap.at < 600) {
        const hit = under(at.x, at.y)
        if (hit !== null) now.current.onSelect(hit === now.current.selected ? null : hit)
        else now.current.onSelect(null)
      } else if (touch.size === 0 && tap?.far && performance.now() - lastMove < 90 && !still) glide.on = true
      tap = null
    }
    function wheel(e: WheelEvent) {
      if (!sp) return
      e.preventDefault()
      aim = null; glide.on = false
      if (e.ctrlKey) eye = keep({ ...eye, away: eye.away * Math.exp(e.deltaY * 0.01) })
      else travel(-e.deltaX * 0.5, -e.deltaY * 0.6, 16)
      setMoved(true)
    }
    const stop = (e: Event) => e.preventDefault()
    // A phone may take the drawing away while the app is in the background: start again when it is back
    const again = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', again); fail('the drawing was lost', true) } }
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); if (document.hidden) document.addEventListener('visibilitychange', again); else again() }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })
    canvas.addEventListener('gesturestart', stop)
    canvas.addEventListener('gesturechange', stop)
    canvas.addEventListener('webglcontextlost', lost)
    // For the app's own checks: where a dream is on the screen
    ;(canvas as HTMLCanvasElement & { pointOf?: (i: number) => { x: number; y: number } | null }).pointOf = i => {
      const r = canvas.getBoundingClientRect(), s = spots[i]
      return s ? { x: r.left + s.x, y: r.top + s.y } : null
    }

    frame = requestAnimationFrame(draw)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', again)
      watch.disconnect()
      pictures.forEach(x => gl.deleteTexture(x.tex))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }, [])

  const day = (iso: string, kind: 'month' | 'week') => {
    const d = new Date(iso)
    if (kind === 'week') return d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })
    return d.toLocaleDateString(locale(), { month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
  }
  names.current.length = strands.length
  dates.current.length = space.rings.length
  return (
    <div ref={holder} className="dspace">
      {space.rings.map((r, i) => <span key={`${r.date}${i}`} ref={el => { dates.current[i] = el }} className="dspace-date" aria-hidden="true">{day(r.date, r.kind)}</span>)}
      {strands.map((th, i) => (
        <button key={th.mark.key} ref={el => { names.current[i] = el }} className={`dspace-name is-tone-${th.tone}`} onClick={() => props.onTheme(th.mark.key)}
          aria-label={`${markLabel(th.mark)}, ${plural(th.dreams.length, '{n} dream', '{n} dreams')}. ${t('What it may mean')}`}>
          <i />{markLabel(th.mark)}<small>{th.dreams.length}</small>
        </button>
      ))}
    </div>
  )
})
