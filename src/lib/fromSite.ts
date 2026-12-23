// What somebody did on the website before signing up. Written by site/reading.js and site/learn.js.
const KEY = 'dj_from_site'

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
