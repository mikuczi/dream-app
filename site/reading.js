// The free reading: say one dream or tap what was in it. Everything happens in this page.
import { PICTURES, picturesIn, readings } from '/site/schools.js'

const $ = s => document.querySelector(s), ask = $('#ask'), back = $('#back'), talk = $('#talk'), say = $('#say'), open = $('#open'), lang = $('#lang')
const picks = [...document.querySelectorAll('.was-in .picks button')], heard = $('.picks.noticed')
const FIRST = say.textContent
let said = '', chosen = new Set(), rec = null, live = false

const mine = (navigator.language || '').slice(0, 2)
lang.value = { de: 'de-DE', pl: 'pl-PL' }[mine] ?? 'en-US'

const tell = (text, words = false) => { say.textContent = text; say.classList.toggle('words', words) }
const list = () => PICTURES.filter(p => chosen.has(p.id))

/* ── Tap what was in it ── */
picks.forEach(b => b.addEventListener('click', () => {
  chosen.has(b.dataset.id) ? chosen.delete(b.dataset.id) : chosen.add(b.dataset.id)
  b.setAttribute('aria-pressed', chosen.has(b.dataset.id)); open.hidden = !chosen.size
}))
open.addEventListener('click', () => { said = list().map(p => p.said + '.').join(' '); show(list()) })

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
  const all = readings(said, pictures)
  document.querySelectorAll('.readings section').forEach(s => { s.querySelector('.text').textContent = all.find(r => r.school.id === s.dataset.school).text })
}
function show(pictures) {
  $('#said').textContent = said
  // What it noticed. Tapping one changes what the schools ask about.
  heard.replaceChildren(...PICTURES.map(p => {
    const b = document.createElement('button'); b.textContent = p.label; b.setAttribute('aria-pressed', chosen.has(p.id)); b.hidden = pictures.length > 0 && !chosen.has(p.id)
    b.onclick = () => { chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); b.setAttribute('aria-pressed', chosen.has(p.id)); fill(list()) }
    return b
  }))
  fill(pictures); ask.hidden = true; back.hidden = false; back.classList.add('opened')
  scrollTo({ top: 0, behavior: 'instant' }); back.focus({ preventScroll: true })
}
$('#keep').addEventListener('click', () => { try { localStorage.setItem('dj_from_site', JSON.stringify({ dream: said, at: Date.now() })) } catch { /* private window: the app opens empty */ } })
$('#again').addEventListener('click', () => {
  said = ''; chosen = new Set(); picks.forEach(b => b.setAttribute('aria-pressed', false)); open.hidden = true
  tell(FIRST); back.hidden = true; ask.hidden = false; scrollTo({ top: 0, behavior: 'instant' }); talk.focus()
})
