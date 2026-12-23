// One box on /learn and /blog. It searches everything we have written. If you typed a dream, it offers to read it.
import { SCHOOLS, picturesIn } from '/site/schools.js'

const form = document.querySelector('.finder'), q = form.querySelector('input'), found = document.querySelector('.found')
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/ł/g, 'l')
const words = s => plain(s).split(/[^a-z0-9]+/).filter(Boolean)
// Words nearly everybody types here. They only count when there is nothing else to go on.
const SMALL = new Set('a an and are about all am at be can did do does dream dreamed dreaming dreams dreamt for from had have having how i if in is it last me mean meaning means my night of on or so that the their there they this to was we were what when where who why with you your'.split(' '))

let list
const load = () => list ??= fetch('/site/search.json').then(r => { if (!r.ok) throw r; return r.json() })
  .then(all => all.map(x => ({ ...x, title: words(x.t), more: words(x.w + ' ' + x.d) })))
  .catch(() => { list = undefined; return null })

function search(all, text) {
  let ask = words(text).filter(w => !SMALL.has(w))
  if (!ask.length) ask = words(text)
  return all.map(x => {
    let hits = 0, score = 0
    for (const w of ask) {
      // "nightmares" should find "nightmare", so long words also match without their ending
      const stem = w.length > 5 ? w.replace(/(ing|es|s|ed)$/, '') : w
      const s = x.title.includes(w) ? 14 : x.title.some(t => t.startsWith(stem)) ? 10 : x.more.includes(w) ? 6 : x.more.some(t => t.startsWith(stem)) ? 4 : 0
      if (s) hits++
      score += s
    }
    return { x, rank: hits * 20 + score, hits }
  }).filter(r => r.hits >= Math.max(1, Math.ceil(ask.length / 2))).sort((a, b) => b.rank - a.rank).map(r => r.x)
}

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }

function reader(text, first) {
  const pick = SCHOOLS.map(s => el('button', { type: 'button', textContent: s.name, onclick: () => {
    try { sessionStorage.setItem('dj_tell', text) } catch { /* private window: they can say it again there */ }
    location.href = `/reading?school=${s.id}`
  } }))
  return el('div', { className: 'offer' },
    el('h2', { textContent: first ? 'That sounds like a dream.' : 'Did you dream it?' }),
    el('p', { textContent: 'Who should read it first? Two more schools read along.' }),
    el('div', { className: 'picks' }, ...pick))
}

const row = x => {
  const img = el('span', { className: 'door' })
  if (x.p) img.append(el('img', { src: x.p, alt: '', loading: 'lazy', style: `object-position:${x.at ?? '50%'} 50%` }))
  return el('li', {}, el('a', { href: x.u }, img, el('span', { className: 'kind', textContent: x.k }), el('h3', { textContent: x.t }), el('p', { textContent: x.d })))
}

let turn = 0
async function look(everything = false) {
  const text = q.value.trim(), mine = ++turn
  history.replaceState(null, '', text ? `?q=${encodeURIComponent(text)}` : location.pathname)
  if (text.length < 2) { found.hidden = true; found.replaceChildren(); return }
  const all = await load()
  if (mine !== turn) return
  if (!all) { found.replaceChildren(el('p', { textContent: 'The search didn’t load. Everything is still in the lists below.' })); found.hidden = false; return }

  const hits = search(all, text), asks = /\?\s*$|^(why|what|how|do|does|did|can|could|is|are|who|should|when|where|which)\b/i.test(text)
  const n = words(text).length, pictures = picturesIn(text).length, dream = !asks && (n > 5 || (pictures > 0 && /\b(i|my|me)\b/i.test(text)))
  const shown = everything ? hits : hits.slice(0, dream ? 3 : 6), out = []
  if (dream) out.push(reader(text, true))
  if (hits.length) {
    out.push(el('p', { className: 'count', role: 'status', textContent: dream ? 'Also here:' : hits.length === 1 ? 'One answer.' : `${hits.length} answers.` }), el('ul', { className: 'rows' }, ...shown.map(row)))
    if (shown.length < hits.length) out.push(el('button', { type: 'button', className: 'under', textContent: `Show all ${hits.length}`, onclick: () => look(true) }))
  } else if (!dream) {
    out.push(el('p', { className: 'count', role: 'status', textContent: 'Nothing on that yet.' }))
  }
  if (!dream && pictures) out.push(reader(text, false))
  if (!dream && hits.length < 3) out.push(el('button', { type: 'button', className: 'under', textContent: 'Ask us to write about it', onclick: () => {
    const box = document.querySelector('form[data-note=topic] textarea')
    if (!box) { location.href = `/learn?ask=${encodeURIComponent(text)}#ask-for`; return }
    box.value = text; box.scrollIntoView({ block: 'center' }); box.focus({ preventScroll: true })
  } }))
  found.replaceChildren(...out); found.hidden = false
}

let wait
q.addEventListener('focus', load, { once: true })
q.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(look, 140) })
form.addEventListener('submit', e => { e.preventDefault(); clearTimeout(wait); look(); q.blur() })
form.querySelectorAll('.hints button').forEach(b => b.addEventListener('click', () => { q.value = b.textContent; look() }))

const from = new URLSearchParams(location.search)
if (from.get('q')) { q.value = from.get('q').slice(0, 600); look() }
if (from.get('ask')) { const box = document.querySelector('form[data-note=topic] textarea'); if (box) box.value = from.get('ask').slice(0, 600) }
