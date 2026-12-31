// What the iPhone app does with the newest version on the update server (lib/liveUpdate.ts asks, this decides).
// Kept apart, without anything from the phone, so tests/liveUpdate.test.ts can try every case.

/** latest.json on the update server, written by scripts/iphone-update.mjs */
export interface Latest {
  /** Null: everything was withdrawn, so there is nothing to install */
  id: string | null
  /** When it was built, in seconds. A newer version always has a higher number. */
  build: number
  /** The App Store or TestFlight builds it works in, like "6". Others need a new build from Apple first. */
  builds: string[]
  signature: string
  /** Versions that turned out to be broken */
  bad: string[]
}

export interface Phone {
  /** The build from Apple, like "6" */
  app: string
  /** When the code that runs now was built */
  running: number
  /** The update that runs now, or null for the version inside the app */
  current: string | null
  /** The update that starts the next time the app opens, or null for the version inside the app */
  next: string | null
  /** Updates that didn't start on this phone. The phone went back by itself and must not try them again. */
  blocked: string[]
}

const NAME = /^[\w-]{1,60}$/
const texts = (list: unknown): string[] => Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []

/** Only what looks right gets through; a wrong or missing file means: no update. */
export function readLatest(raw: unknown): Latest | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = r.id === null ? null : typeof r.id === 'string' && NAME.test(r.id) ? r.id : undefined
  if (id === undefined || (id !== null && (!Number.isFinite(r.build) || typeof r.signature !== 'string' || !r.signature))) return null
  return { id, build: Number(r.build) || 0, builds: texts(r.builds), signature: String(r.signature ?? ''), bad: texts(r.bad) }
}

/** 'install': get it, and use it the next time the app opens. 'go-back': the version inside the app next time. */
export function choose(latest: Latest, phone: Phone): 'install' | 'go-back' | 'nothing' {
  const { current, next } = phone
  if (next !== null && latest.bad.includes(next)) return 'go-back'
  if (next === null && current !== null) return 'nothing' // on its way back already
  if (latest.id === null || latest.bad.includes(latest.id) || phone.blocked.includes(latest.id)) return 'nothing'
  if (latest.id === current || latest.id === next) return 'nothing'
  if (!latest.builds.includes(phone.app)) return 'nothing'
  return latest.build > phone.running ? 'install' : 'nothing'
}
