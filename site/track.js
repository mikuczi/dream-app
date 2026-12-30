// Product analytics of our own (backend/analytics.js): a visit to the website and where it came from.
// A random id for this browser goes along on the links into the app (?aid=), so the app can tell the
// visit led there. No names, no email, no cookies, nothing from another company. Nothing at all when the
// browser asks not to be tracked.
(function () {
  var n = navigator
  if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.globalPrivacyControl === true) return
  if (!/speakwithdreams\.(com|vercel\.app)$/.test(location.hostname)) return
  var API = 'https://speakwithdreams-api.vercel.app/events'
  var aid
  try {
    aid = localStorage.getItem('dj_site_aid')
    if (!aid) { aid = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g, ''); localStorage.setItem('dj_site_aid', aid) }
  } catch (e) { return }

  var q = new URLSearchParams(location.search)
  var p = { path: location.pathname }
  var src = q.get('utm_source') || q.get('ref') || (q.get('fbclid') ? 'facebook' : q.get('gclid') ? 'google' : '')
  if (src) p.src = src
  if (q.get('utm_medium')) p.medium = q.get('utm_medium')
  if (q.get('utm_campaign')) p.campaign = q.get('utm_campaign')
  try {
    var host = document.referrer ? new URL(document.referrer).hostname : ''
    if (host && !/speakwithdreams\./.test(host)) p.ref = host
  } catch (e) {}

  var once = 'dj_site_landed_' + new Date().toISOString().slice(0, 10)
  var first = !sessionStorage.getItem(once)
  if (first) {
    sessionStorage.setItem(once, '1')
    var body = JSON.stringify({ anon: aid, platform: 'site', events: [{ t: Date.now(), n: 'landing', p: p }] })
    if (!(n.sendBeacon && n.sendBeacon(API, new Blob([body], { type: 'text/plain' })))) {
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: body, keepalive: true }).catch(function () {})
    }
  }

  // Links into the app carry this id and the visit's tags along.
  function carry(a) {
    try {
      var u = new URL(a.getAttribute('href'), location.href)
      var toApp = u.hostname === 'app.speakwithdreams.com' || (u.hostname === location.hostname && /^\/app(\/|$)/.test(u.pathname))
      if (!toApp || u.searchParams.has('aid')) return
      u.searchParams.set('aid', aid)
      ;['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { if (q.get(k) && !u.searchParams.has(k)) u.searchParams.set(k, q.get(k)) })
      if (!q.get('utm_source') && p.ref && !u.searchParams.has('utm_source')) u.searchParams.set('ref', p.ref)
      // On speakwithdreams.com /app only redirects to the app's own address: go there straight away.
      if (location.hostname === 'speakwithdreams.com' && u.hostname === location.hostname) { u.hostname = 'app.speakwithdreams.com'; u.pathname = '/' }
      a.setAttribute('href', u.hostname === location.hostname ? u.pathname + u.search : u.toString())
    } catch (e) {}
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('a[href]'), carry) }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all()
})()
