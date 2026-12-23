// On every page: the Learn menu. On the Learn pages: the top bar in the light part, the eight doors, the course list.
{
  const menu = document.querySelector('.learn')
  if (menu) {
    addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false })
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus() } })
  }

  // The app picks this up after sign-in (src/lib/fromSite.ts)
  document.querySelectorAll('[data-course]').forEach(a => a.addEventListener('click', () => {
    try { localStorage.setItem('dj_from_site', JSON.stringify({ course: true, at: Date.now() })) } catch { /* private window: they can still switch it on in Settings */ }
  }))

  const day = document.querySelector('.close')
  if (day) { const look = () => document.body.classList.toggle('morning', day.getBoundingClientRect().top < 44); addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); look() }

  const tabs = [...document.querySelectorAll('.eight [role=tab]')]
  if (tabs.length) {
    document.documentElement.classList.add('js')
    const open = (t, focus) => {
      tabs.forEach(x => {
        const on = x === t
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1
        document.getElementById(x.getAttribute('aria-controls')).classList.toggle('now', on)
      })
      // The picture moves along with the door, so each one opens onto its own part of the dream
      t.parentElement.style.setProperty('--at', `${tabs.indexOf(t) / (tabs.length - 1) * 100}%`)
      if (focus) t.focus()
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => open(t))
      t.addEventListener('keydown', e => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
        if (to !== undefined) { e.preventDefault(); open(tabs[(to + tabs.length) % tabs.length], true) }
      })
    })
    open(tabs[0])
  }
}
