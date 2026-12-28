// On every page: the Learn menu. On the Learn pages: the top bar in the light part, the eight doors, the course list.
{
  const menu = document.querySelector('.learn')
  if (menu) {
    addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false })
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus() } })
  }

  // What somebody did here, for the app to pick up after sign-in (src/lib/fromSite.ts).
  // The app has its own address, where it can't read what this one saved, so there it travels in the link.
  // Behind the # because browsers never send that part to a server.
  window.takeToApp = (link, what) => {
    if (location.hostname === 'speakwithdreams.com') { link.href = `https://app.speakwithdreams.com/#from-site=${encodeURIComponent(JSON.stringify(what))}`; return }
    try { localStorage.setItem('dj_from_site', JSON.stringify({ ...what, at: Date.now() })) } catch { /* private window: the app opens empty */ }
  }
  document.querySelectorAll('[data-course]').forEach(a => a.addEventListener('click', () => takeToApp(a, { course: true })))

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
