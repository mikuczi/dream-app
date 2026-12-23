// The two small forms: "ask us to write about it" and "mine was weirder".
// A note goes into the siteNotes collection. The rules (firestore.rules) let anybody add one and nobody read it
// until somebody here sets `shown` to true. Then it appears under the article it was sent from.
const NOTES = 'https://firestore.googleapis.com/v1/projects/dream-app-42fba/databases/(default)/documents'
const here = location.pathname.replace(/\/$/, '') || '/'

document.querySelectorAll('form[data-note]').forEach(form => {
  const box = form.querySelector('textarea'), says = form.querySelector('[role=status]'), send = form.querySelector('[type=submit]')
  const first = says.textContent
  box.addEventListener('input', () => { says.textContent = first })
  form.addEventListener('submit', async e => {
    e.preventDefault()
    const text = box.value.trim()
    if (text.length < 3) { says.textContent = 'Write a few words first.'; box.focus(); return }
    send.disabled = true; says.textContent = 'Sending…'
    try {
      // A field people can’t see. Only a robot fills it in.
      if (!form.elements.website.value) {
        const r = await fetch(`${NOTES}/siteNotes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: {
          kind: { stringValue: form.dataset.note }, text: { stringValue: text.slice(0, 800) }, page: { stringValue: here },
          share: { booleanValue: form.elements.share?.checked === true }, shown: { booleanValue: false },
        } }) })
        if (!r.ok) throw r
      }
      form.classList.add('sent'); says.textContent = form.dataset.thanks; says.tabIndex = -1; says.focus()
    } catch {
      says.textContent = 'That didn’t send. Your words are still here. Try again in a moment.'
    } finally { send.disabled = false }
  })
})

// What other people sent, once somebody here has said yes to it
const board = document.querySelector('.sent-in')
if (board) {
  const is = (field, value) => ({ fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value } })
  const get = async () => {
    const r = await fetch(`${NOTES}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'siteNotes' }], limit: 30, where: { compositeFilter: { op: 'AND', filters: [is('shown', { booleanValue: true }), is('page', { stringValue: here })] } },
    } }) })
    if (!r.ok) return
    const notes = (await r.json()).filter(x => x.document?.fields?.text?.stringValue)
    if (!notes.length) return
    board.querySelector('ul').replaceChildren(...notes.map(x => { const li = document.createElement('li'); li.textContent = x.document.fields.text.stringValue; return li }))
    board.hidden = false
  }
  new IntersectionObserver((seen, eye) => { if (seen.some(s => s.isIntersecting)) { eye.disconnect(); get().catch(() => {}) } }, { rootMargin: '600px' }).observe(board.parentElement)
}
