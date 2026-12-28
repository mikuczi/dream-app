// What somebody did on the website before signing up. Written by site/reading.js and site/learn.js.
const KEY = 'dj_from_site'

// On our own domain the website is at speakwithdreams.com and the app at app.speakwithdreams.com. They can't
// read each other's storage, so there it comes in the link (takeToApp in site/learn.js). Only taken from our
// website: otherwise a link anywhere could put a dream into somebody's journal.
const LINK = '#from-site='
if (typeof window !== 'undefined' && window.location.hash.startsWith(LINK)) {
  try {
    if (new URL(document.referrer).origin === 'https://speakwithdreams.com') {
      const { dream, course } = JSON.parse(decodeURIComponent(window.location.hash.slice(LINK.length)))
      localStorage.setItem(KEY, JSON.stringify({ dream, course, at: Date.now() }))
    }
  } catch { /* a broken link: the app opens empty */ }
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

/** Is something waiting? For the sign-in screen, which should say so. */
export function waitingFromSite(): 'dream' | 'course' | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!raw || !(Date.now() - raw.at < 86_400_000)) return null
    return typeof raw.dream === 'string' ? 'dream' : raw.course === true ? 'course' : null
  } catch { return null }
}

/** Reads it once and forgets it. Ignored after a day: whoever opens the app then may be somebody else. */
export function takeFromSite(): { dream?: string; course?: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    localStorage.removeItem(KEY)
    if (!raw || !(Date.now() - raw.at < 86_400_000)) return {}
    return { dream: typeof raw.dream === 'string' ? raw.dream.slice(0, 8000) : undefined, course: raw.course === true }
  } catch { return {} }
}
