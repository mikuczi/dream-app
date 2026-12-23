{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => x * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const tall = matchMedia('(max-aspect-ratio: 1/1), (max-width: 760px) and (min-height: 501px)') // the upright layout in site.css
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

if (still) $$('video').forEach(v => { v.autoplay = false; v.pause() })

/* ── The voice note ── */
const take = $('#take'), play = $('#play'), len = $('#len'), LONG = NOTE.length / 30
play.onclick = () => { if (take.paused) { mine?.pause(); take.play() } else take.pause() }
take.onplay = take.onpause = take.onended = () => {
  play.classList.toggle('on', !take.paused)
  play.setAttribute('aria-label', take.paused ? 'Play this voice note' : 'Pause')
}
// Loudest moment in each slice of a recording, as n bars
const bars = (env, n) => Array.from({ length: n }, (_, i) => Math.max(.08, ...env.slice(Math.floor(i * env.length / n), Math.floor((i + 1) * env.length / n))))

/* ── One shot: every bar of the note is a door ── */
const N = 34, amp = bars(NOTE, N)
const night = $('.night'), stage = $('.stage'), doors = $('.doors'), imgs = $$('.doors img'), shade = $('.shade'), lamp = $('.lamp'), bed = $('.bed')
const send = $('.send'), chat = $('.chat'), slot = $('.note .bars'), was = $('.was'), words = $$('.wheel span'), told = $$('.told q'), kept = $('.kept'), phone = $('.phone'), inside = [$('.page'), $('.phone ul')]
let cur = -1, last = 0, sent = 0

// One continuous film whose clock is the scroll. Until it has loaded (or if it can't), the four stills stand in.
const film = $('.film'), REEL = [[.14, 0], [.3717, 5.5], [.535, 11.9], [.698, 16.8], [.81, 20.35]] // [scroll, second]
const reelAt = c => { let k = 1; while (k < REEL.length - 1 && c > REEL[k][0]) k++; const [a, s] = REEL[k - 1], [b, e] = REEL[k]; return mix(s, e, cl((c - a) / (b - a))) }
if (!still) fetch(innerWidth / innerHeight < .74 ? '/site/media/dream-phone.mp4' : '/site/media/dream.mp4').then(r => { if (!r.ok) throw 0; return r.blob() }).then(async b => {
  film.src = URL.createObjectURL(b); film.load()
  await new Promise((ok, no) => { film.onloadeddata = ok; film.onerror = no })
  await film.play(); film.pause() // iPhones only show frames of a video that has played once
  film.currentTime = reelAt(Math.max(0, cur)); await new Promise(r => { film.onseeked = r })
  film.classList.add('ready')
}).catch(() => {})
const spot = el => { const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height } }
const frame = now => {
  requestAnimationFrame(frame)
  const dt = Math.min((now - last) / 1000, .1); last = now
  const r = night.getBoundingClientRect(), H = stage.clientHeight, W = stage.clientWidth
  if (r.top > innerHeight || r.bottom < 0) return
  const goal = cl(-r.top / (r.height - H))
  cur = cur < 0 || still ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * 7))
  if (r.top < innerHeight * .45) sent += dt

  const g = cl((cur - .12) / .11), wide = sm(cl((cur - .2) / .07)), shut = sm(cl((cur - .81) / .1)), ui = sm(cl((cur - .89) / .05))
  // Words around the picture
  const gone = 1 - sm(cl((cur - .12) / .05))
  send.style.opacity = gone; send.style.visibility = gone ? 'visible' : 'hidden'; bed.style.opacity = 1 - sm(cl((cur - .12) / .09))
  const rec = still || g > 0 ? 1 : cl(sent / 2.6)
  if (take.paused) len.textContent = clock(LONG * rec)
  else len.textContent = clock(take.currentTime)
  chat.classList.toggle('sent', rec === 1 && (still || g > 0 || sent > 3.2))

  if (film.classList.contains('ready') && !film.seeking) { const t = Math.min(reelAt(cur), film.duration - .04); if (Math.abs(t - film.currentTime) > .02) film.currentTime = t }

  // The door layer
  if (shut > 0) {
    const p = spot(phone), a = [p.x, p.y, W - p.x - p.w, H - p.y - p.h].map(v => mix(0, v, shut)), look = getComputedStyle(phone), rad = parseFloat(look.borderRadius) * shut
    doors.style.clipPath = `inset(${a[1]}px ${a[2]}px ${a[3]}px ${a[0]}px round ${rad}px)`
    const sc = Math.max(W / 1920, H / 1080), lampY = H / 2 + (.56 - .5) * 1080 * sc
    const lampAt = p.y + (parseFloat(look.paddingTop) * .7 || p.h * .36) // on phones the page starts lower and the lamp sits in that gap
    const zoom = Math.max(1, (Math.min(H, p.y + p.h) - lampAt) / (H - lampY)) // enough to keep filling the closing door below the lamp
    for (const el of [film, imgs[3]]) {
      el.style.translate = `${mix(0, p.x + p.w / 2 - W / 2, shut)}px ${mix(0, lampAt - lampY, shut)}px`
      el.style.scale = mix(1, zoom, shut)
    }
  } else {
    for (const el of [film, imgs[3]]) { el.style.translate = 'none'; el.style.scale = 'none' }
    if (wide === 1) doors.style.clipPath = 'none'
    else {
      const b = spot(slot), t = take.paused ? 1 : take.currentTime / LONG
      let d = ''
      for (let i = 0; i < N; i++) {
        const far = Math.abs(i + .5 - N / 2) / (N / 2), o = sm(g), tall = sm(cl(g * 1.6 - far * .4 - (1 - amp[i]) * .2)), up = cl(rec * N - i)
        const h = mix(Math.max(3, amp[i] * b.h) * up, H * 1.04, tall * tall), y = mix(b.y + b.h / 2, H / 2, o)
        const w = mix(mix(Math.max(2.5, b.w / N * .4), W / N * .4, o), W / N + 1, wide), x = mix(b.x + (i + .5) * b.w / N, (i + .5) * W / N, o)
        const q = Math.min(w / 2, h / 2) * (1 - o)
        if (h < .5) continue
        d += `M${x - w / 2 + q} ${y - h / 2}h${w - 2 * q}a${q} ${q} 0 0 1 ${q} ${q}v${h - 2 * q}a${q} ${q} 0 0 1 ${-q} ${q}h${2 * q - w}a${q} ${q} 0 0 1 ${-q} ${-q}v${2 * q - h}a${q} ${q} 0 0 1 ${q} ${-q}z`
      }
      doors.style.clipPath = `path('${d || 'M0 0z'}')`
      const head = b.x + b.w * t
      lamp.style.background = t < 1 && !g ? `linear-gradient(90deg,#f1e3cc ${head}px,#8b857b ${head + 1}px)` : '#f1e3cc'
    }
  }
  lamp.style.opacity = 1 - sm(cl((cur - .15) / .08))
  shade.style.opacity = wide * (1 - shut)

  // The dream turns
  const f = cl((cur - .29) / .49) * 3, snap = Math.floor(f) + sm(cl((f % 1 - .28) / .44))
  imgs.forEach((m, i) => { const d = snap - i; m.style.opacity = i ? cl(1 + d) : 1; m.style.scale = 1.16 - cl((d + 1) / 2) * .12 })
  // Side by side the other words hang around as ghosts. Upright, “I was” sits right above the word, so they clear out.
  const up = tall.matches
  words.forEach((w, i) => { const d = i - snap, a = Math.abs(d); w.style.transform = `translateY(${d * (up ? .6 : 1.28)}em)`; w.style.filter = a < .02 ? 'none' : `blur(${Math.min(a * (up ? 14 : 5), 14)}px)`; w.style.opacity = Math.max(0, 1 - a * (up ? 1.9 : .42)) })
  const say = sm(cl((cur - .235) / .04)) * (1 - sm(cl((cur - .8) / .04)))
  told.forEach((q, i) => { q.style.opacity = cl(1 - Math.abs(i - snap) * 2.6) * say })
  was.style.opacity = say
  kept.style.opacity = ui; kept.style.visibility = ui ? 'visible' : 'hidden'
  phone.style.opacity = cl((shut - .9) / .1); inside.forEach(e => { e.style.opacity = ui })
}
requestAnimationFrame(frame)

/* ── Morning comes through a door too ── */
const day = $('.day'), app = $('.app'), edge = $('meta[name=theme-color]')
const dawn = () => {
  const top = day.getBoundingClientRect().top, t = still ? 1 : sm(cl((innerHeight - top) / (innerHeight * .62)))
  day.style.clipPath = t < 1 ? `inset(0 ${(1 - t) * 46}%)` : 'none'
  day.firstElementChild.style.opacity = cl((t - .8) / .2)
  document.body.classList.toggle('morning', top < 44)
  if (tall.matches) edge.content = top < 44 ? '#f1e3cc' : '#07090c' // Safari paints its own bars in this
  document.body.classList.toggle('solid', app.getBoundingClientRect().top < 84) // past the film the bar gets a plain background
}
addEventListener('scroll', dawn, { passive: true }); addEventListener('resize', dawn); dawn()

/* ── The three screens, swiped on a phone ── */
const reel = $('.app ul'), shots = $$('li', reel), steps = $$('.steps i')
const settle = () => {
  const mid = reel.scrollLeft + reel.clientWidth / 2, gap = l => Math.abs(l.offsetLeft - reel.offsetLeft + l.offsetWidth / 2 - mid)
  const on = shots.reduce((a, b) => gap(b) < gap(a) ? b : a)
  shots.forEach((l, i) => { l.classList.toggle('on', l === on); steps[i].classList.toggle('on', l === on) })
}
reel.classList.add('swipe'); reel.addEventListener('scroll', settle, { passive: true }); addEventListener('resize', settle); settle()

/* ── A month of nights ── */
const HEIGHT = [38, 0, 62, 24, 0, 80, 46, 0, 30, 96, 0, 54, 34, 72, 0, 0, 44, 88, 28, 0, 66, 50, 0, 76, 36, 0, 100, 42, 58, 0, 70]
const PLACES = [
  ['Water', 'water.jpg', { 3: 'The kitchen had a tide', 10: 'Swimming to the office', 18: 'Rain, but indoors', 31: 'The lamp was still on' }],
  ['Flying', 'fly.jpg', { 6: 'Over the old school', 14: 'Too high to shout down', 27: 'The city was breathing' }],
  ['Horses', 'run.jpg', { 7: 'They knew my name', 21: 'One of them', 24: 'No fences this time', 29: 'Running before the storm' }],
  ['Garden', 'small.jpg', { 1: 'Grandma’s gate', 12: 'Taller than our house', 25: 'Somebody was humming' }],
]
const LOOK = { 'water.jpg': [51, 88, 66, 40], 'fly.jpg': [50, 36, 72], 'run.jpg': [44, 20, 62, 78], 'small.jpg': [50, 26, 74] } // which part of the picture each door opens on
const wall = $('.nights'), cells = HEIGHT.map(h => { const i = document.createElement('i'); i.style.setProperty('--h', h ? h + '%' : '5px'); wall.append(i); return i })
const choose = k => {
  const [, pic, on] = PLACES[k]
  $$('.places button').forEach((b, i) => b.setAttribute('aria-pressed', i === k))
  wall.classList.remove('pick')
  cells.forEach((c, i) => { c.classList.toggle('lit', !!on[i + 1]); if (on[i + 1]) { c.style.setProperty('--pic', `url(/site/media/${pic})`); c.style.setProperty('--at', LOOK[pic][Object.keys(on).indexOf(String(i + 1))] + '%') } })
  $('.came').replaceChildren(...Object.entries(on).map(([day, title]) => {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), t = document.createElement('b')
    s.textContent = `${day} January`; t.textContent = title; t.style.fontWeight = 400; b.append(s, t); li.append(b)
    const show = v => { wall.classList.toggle('pick', v); cells.forEach((c, i) => c.classList.toggle('now', v && i + 1 == day)) }
    b.onpointerenter = b.onfocus = b.onclick = () => show(true); b.onpointerleave = b.onblur = () => show(false)
    return li
  }))
}
PLACES.forEach(([name], k) => { const b = document.createElement('button'); b.textContent = name; b.onclick = () => choose(k); $('.places').append(b) })
choose(0)

/* ── Talk to the page ── */
const hold = $('#hold'), hint = $('#hint'), box = $('.try'), mineBox = $('.mine'), again = $('#again')
let mine = null, ear = null, state = 'idle', downAt = 0, tapMode = false, heard = [], t0 = 0
const START = 'Hold to talk. What you say here stays on this page.'
const level = now => {
  if (ear) { ear.node.getFloatTimeDomainData(ear.buf); let s = 0; for (const x of ear.buf) s += x * x; const v = Math.min(1, (Math.sqrt(s / ear.buf.length) * 9) ** .8); heard.push(v); return v }
  if (mine && !mine.paused) return heard[Math.floor(mine.currentTime / Math.max(.1, mine.long) * heard.length)] || 0
  if (!take.paused) return NOTE[Math.floor(take.currentTime * 30)] || 0
  return .05 + .04 * Math.sin(now / 900)
}
async function start() {
  if (state !== 'idle') return
  state = 'asking'; take.pause(); mine?.pause()
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), node = ctx.createAnalyser(); node.fftSize = 1024
    ctx.createMediaStreamSource(stream).connect(node); ctx.resume()
    const rec = new MediaRecorder(stream), bits = []; rec.ondataavailable = e => bits.push(e.data)
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); ctx.close()
      if (mine) { mine.pause(); URL.revokeObjectURL(mine.src) }
      mine = new Audio(URL.createObjectURL(new Blob(bits, { type: rec.mimeType }))); mine.long = (performance.now() - t0) / 1000
      mine.onplay = mine.onpause = mine.onended = () => { again.classList.toggle('on', !mine.paused); again.setAttribute('aria-label', mine.paused ? 'Play your voice note' : 'Pause') }
      $('.bars', mineBox).innerHTML = bars(heard, 34).map(v => `<i style="height:${Math.round(8 + v * 92)}%"></i>`).join('')
      $('.len', mineBox).textContent = clock(mine.long); mineBox.hidden = false
      hint.textContent = 'That’s all you do tomorrow morning.'
    }
    heard = []; t0 = performance.now(); rec.start(); ear = { node, buf: new Float32Array(node.fftSize), rec }; state = 'on'
    mineBox.hidden = true; box.classList.add('live'); hold.setAttribute('aria-pressed', 'true')
    hint.textContent = tapMode ? 'Listening. Tap again when you’re done.' : 'Listening. Let go when you’re done.'
    ear.stop = setTimeout(stop, 60000)
  } catch {
    state = 'idle'; hint.textContent = 'This browser isn’t sharing a microphone, so here is somebody else’s morning.'
    take.play().catch(() => {})
  }
}
function stop() {
  if (state !== 'on') return
  clearTimeout(ear.stop); ear.rec.stop(); ear = null; state = 'idle'
  box.classList.remove('live'); hold.setAttribute('aria-pressed', 'false')
}
const up = () => { if (!downAt) return; const short = performance.now() - downAt < 400; downAt = 0; if (short || state === 'asking') { tapMode = true; if (state === 'on') hint.textContent = 'Listening. Tap again when you’re done.' } else stop() }
hold.onpointerdown = e => { if (state === 'on') { stop(); return } e.preventDefault(); hold.focus({ preventScroll: true }); tapMode = false; downAt = performance.now(); start() }
addEventListener('pointerup', up); addEventListener('pointercancel', up)
hold.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); if (state === 'on') stop(); else { tapMode = true; start() } } }
hold.onclick = e => { if (e.detail === 0 && state === 'idle') { tapMode = true; start() } } // screen readers
hold.oncontextmenu = e => e.preventDefault()
again.onclick = () => { if (!mine) return; if (mine.paused) { take.pause(); mine.play() } else mine.pause() }

/* Rings that carry the loudness of the moment they left the middle, as in the app */
const rings = (canvas, middle, count = 15) => {
  const c = canvas.getContext('2d'), hist = new Float32Array(400); let head = 0, s = 0, go = 0, t = 0, w = 0, h = 0, seen = false, was = 0
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0) }
  const grow = new ResizeObserver(size); grow.observe(canvas); size()
  const sight = new IntersectionObserver(e => { seen = e[0].isIntersecting }); sight.observe(canvas)
  const at = age => { const i = Math.floor(age), a = hist[(head - i + 800) % 400]; return a + (hist[(head - i + 799) % 400] - a) * (age - i) }
  const draw = now => {
    requestAnimationFrame(draw); if (!seen) return
    const dt = Math.min((now - was) / 16.67, 3); was = now; t += dt
    const v = level(now); s += (v - s) * Math.min(1, (v > s ? .3 : .09) * dt); head = (head + 1) % 400; hist[head] = s
    if (!still) go = (go + .007 * dt) % 1
    c.clearRect(0, 0, w, h)
    const cv = canvas.getBoundingClientRect(), m = middle.getBoundingClientRect(), cx = m.left + m.width / 2 - cv.left, cy = m.top + m.height / 2 - cv.top
    const r0 = m.width / 2 + 4, gap = (Math.hypot(w / 2, Math.max(cy, h - cy)) * .9 - r0) / count
    for (let i = 0; i < count; i++) {
      const p = i + go, a = at(p * 7), al = Math.min(p / 1.2, 1) * (1 - p / count) ** 1.3 * (.22 + a * .78), r = r0 + (p + .3) * gap
      if (al < .004) continue
      c.beginPath()
      for (let k = 0; k <= 120; k++) {
        const q = k / 120 * Math.PI * 2, wv = Math.sin(q * 3 + t * .021 - p * .42) * .5 + Math.sin(q * 5 - t * .017 + p * .31) * .32 + Math.sin(q * 9 + t * .034 - p * .77) * .18, d = r + (still ? 0 : wv * a * gap * (.5 + Math.min(p, 5) * .16))
        c.lineTo(cx + Math.cos(q) * d, cy + Math.sin(q) * d)
      }
      c.strokeStyle = `rgba(20,23,28,${al})`; c.lineWidth = .8 + a * 1.1; c.stroke()
    }
  }
  requestAnimationFrame(draw)
}
rings($('.try canvas'), hold)
}
