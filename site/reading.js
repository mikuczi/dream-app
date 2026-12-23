// The free reading: say one dream, type it or tap what was in it, and pick who reads it. Everything happens in this page.
import { PICTURES, SCHOOLS, picturesIn, readings } from '/site/schools.js'

const $ = s => document.querySelector(s), ask = $('#ask'), back = $('#back'), talk = $('#talk'), say = $('#say'), open = $('#open'), lang = $('#lang'), typed = $('#typed')
const picks = [...document.querySelectorAll('.was-in .picks button')], heard = $('.picks.noticed')
const FIRST = say.textContent
let said = '', chosen = new Set(), rec = null, live = false

/* ── Who reads it: up to three of the eight ── */
const AT_ONCE = 3, who = [...document.querySelectorAll('.who button')]
const wanted = new URLSearchParams(location.search).get('school')
let readers = ['jung', 'freud', 'sleep-lab']
if (SCHOOLS.some(s => s.id === wanted)) readers = [wanted, ...readers.filter(id => id !== wanted)].slice(0, AT_ONCE)
const showWho = () => who.forEach(b => b.setAttribute('aria-pressed', readers.includes(b.dataset.school)))
who.forEach(b => b.addEventListener('click', () => {
  const id = b.dataset.school
  if (!readers.includes(id)) readers = [...readers, id].slice(-AT_ONCE) // a fourth one takes the place of the first
  else if (readers.length > 1) readers = readers.filter(x => x !== id)
  showWho()
}))
showWho()

const mine = (navigator.language || '').slice(0, 2)
lang.value = { de: 'de-DE', pl: 'pl-PL' }[mine] ?? 'en-US'

const tell = (text, words = false) => { say.textContent = text; say.classList.toggle('words', words) }
const list = () => PICTURES.filter(p => chosen.has(p.id))

/* ── Tap what was in it ── */
picks.forEach(b => b.addEventListener('click', () => {
  chosen.has(b.dataset.id) ? chosen.delete(b.dataset.id) : chosen.add(b.dataset.id)
  b.setAttribute('aria-pressed', chosen.has(b.dataset.id)); ready()
}))
const ready = () => { open.hidden = !chosen.size && typed.value.trim().length < 3 }
typed.addEventListener('input', ready)
open.addEventListener('click', () => {
  const text = typed.value.trim()
  if (text) { said = text; picturesIn(text).forEach(p => chosen.add(p.id)) } else said = list().map(p => p.said + '.').join(' ')
  show(list())
})

/* ── Say it ── */
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
talk.addEventListener('click', () => live ? stop() : start())

function start() {
  if (!Speech) { tell('This browser can’t turn speech into words. Tap what was in your dream instead, or try Chrome, Safari or Edge.'); return }
  let done = '', failed = ''
  rec = new Speech(); rec.lang = lang.value; rec.continuous = true; rec.interimResults = true
  rec.onresult = e => {
    let now = ''
    for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) done += r[0].transcript.trim() + ' '; else now += r[0].transcript }
    said = (done + now).trim(); tell(said.length > 160 ? '…' + said.slice(-160) : said, true)
  }
  rec.onerror = e => { failed = e.error }
  rec.onend = () => {
    // A long pause ends it in some browsers: keep listening until they tap
    if (live && !failed) { try { rec.start(); return } catch { /* it really stopped */ } }
    quiet()
    if (said) { chosen = new Set(picturesIn(said).map(p => p.id)); show(picturesIn(said)) }
    else tell(/not-allowed|service|capture/.test(failed) ? 'I can’t hear you: this browser isn’t sharing the microphone. You can tap what was in your dream instead.' : 'I didn’t catch anything. Tap and try again, or tap what was in it.')
  }
  said = ''; live = true
  try { rec.start() } catch { quiet(); return }
  ask.classList.add('live'); talk.querySelector('.sr').textContent = 'Stop and read it'; tell('I’m listening.')
}
function stop() { live = false; rec?.stop() }
function quiet() { live = false; ask.classList.remove('live'); talk.querySelector('.sr').textContent = 'Start talking' }

/* ── Read it back ── */
function fill(pictures) {
  const all = readings(said, pictures), box = $('.readings')
  box.querySelectorAll('section').forEach(s => { s.hidden = !readers.includes(s.dataset.school) })
  readers.forEach((id, i) => {
    const s = box.querySelector(`[data-school="${id}"]`)
    s.querySelector('.text').textContent = all.find(r => r.school.id === id).text; s.style.setProperty('--wait', `${i * .35}s`); box.append(s)
  })
}
function show(pictures) {
  $('#said').textContent = said
  // What it noticed. Tapping one changes what the schools ask about.
  heard.replaceChildren(...PICTURES.map(p => {
    const b = document.createElement('button'); b.textContent = p.label; b.setAttribute('aria-pressed', chosen.has(p.id)); b.hidden = pictures.length > 0 && !chosen.has(p.id)
    b.onclick = () => { chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); b.setAttribute('aria-pressed', chosen.has(p.id)); fill(list()) }
    return b
  }))
  // The schools that haven’t read it yet
  const rest = SCHOOLS.filter(s => !readers.includes(s.id)), count = ['', 'One way', 'Two ways', 'Three ways'][readers.length]
  $('#ways').textContent = `${count} to read it.`
  $('#left').textContent = `${{ 5: 'Five', 6: 'Six', 7: 'Seven' }[rest.length]} more doors.`
  $('#names').textContent = rest.map((s, i) => i ? s.name.replace(/^The /, 'the ') : s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')
  fill(pictures); ask.hidden = true; back.hidden = false; back.classList.add('opened')
  scrollTo({ top: 0, behavior: 'instant' }); back.focus({ preventScroll: true })
}
$('#keep').addEventListener('click', () => { try { localStorage.setItem('dj_from_site', JSON.stringify({ dream: said, at: Date.now() })) } catch { /* private window: the app opens empty */ } })
$('#again').addEventListener('click', () => {
  said = ''; typed.value = ''; chosen = new Set(); picks.forEach(b => b.setAttribute('aria-pressed', false)); open.hidden = true
  tell(FIRST); back.hidden = true; ask.hidden = false; scrollTo({ top: 0, behavior: 'instant' }); talk.focus()
})

/* ── A dream typed into the search box on /learn or /blog ── */
try {
  const told = sessionStorage.getItem('dj_tell')
  sessionStorage.removeItem('dj_tell')
  if (told) { said = told.slice(0, 8000); chosen = new Set(picturesIn(said).map(p => p.id)); show(list()) }
} catch { /* private window: they can say it here */ }
