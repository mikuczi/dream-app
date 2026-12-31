// A recording stays on this device until its words are written down, second by second, so closing the app, a flat
// battery or a server that can't write doesn't lose a dream. It never leaves the device from here, and it is
// deleted as soon as the dream is saved or thrown away, and after 30 days in any case.

/** No audio: the phone's speech service wrote the words and there was no recording */
export interface KeptPart { audio?: Blob; text: string }
export interface KeptRecording { id: string; owner: string; at: string; seconds: number; parts: KeptPart[] }

interface Piece { rec: string; part: number; type: string; sound: Blob }
interface Card { id: string; owner: string; at: string; seconds: number; words: string[] }

const DAYS = 30
/** Recorded before signing in: belongs to whoever signs in on this device */
export const GUEST = 'guest'
/** Shorter than this is somebody who opened the recorder and changed their mind */
export const TOO_SHORT = 3
/** Being recorded in this window right now: not "waiting" */
const busy = new Set<string>()
const listeners = new Set<() => void>()
const changed = () => listeners.forEach(f => f())
export function onKeptChange(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f) } }

let opened: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  return opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('dj-recordings', 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('pieces', { autoIncrement: true }).createIndex('rec', 'rec')
      r.result.createObjectStore('cards', { keyPath: 'id' })
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  }).catch(err => { opened = null; throw err })
}
const answer = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })

/** Puts the sound of one dream aside while it is being told. Never throws: without storage the recording still works. */
export class Keeper {
  private card: Card
  private part = -1
  private last: Promise<unknown> = Promise.resolve()
  private gone = false
  /** At least one second of sound is really on the device */
  saved = false
  constructor(owner: string) {
    this.card = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, owner, at: new Date().toISOString(), seconds: 0, words: [] }
    busy.add(this.card.id)
  }
  private then(job: () => Promise<unknown>) { this.last = this.last.then(job).catch(() => {}); return this.last }
  /** A new part begins: a call came in between, or the language changed */
  next() { this.part++; this.card.words[this.part] = '' }
  sound(blob: Blob) {
    if (this.gone) return
    const piece: Piece = { rec: this.card.id, part: Math.max(this.part, 0), type: blob.type, sound: blob }
    this.card.seconds++
    const card = { ...this.card, words: [...this.card.words] }
    void this.then(async () => {
      const t = (await db()).transaction(['pieces', 'cards'], 'readwrite')
      t.objectStore('pieces').add(piece)
      await answer(t.objectStore('cards').put(card))
      this.saved = true
    })
  }
  words(text: string) {
    if (this.gone || this.part < 0 || this.card.words[this.part] === text) return
    this.card.words[this.part] = text
    // Without sound the words are all there is: put them on the device as they come, about once a second
    if (this.card.seconds || this.writing || !text) return
    this.writing = setTimeout(() => {
      this.writing = null
      if (!this.gone) void this.then(() => this.put())
    }, 900)
  }
  private writing: ReturnType<typeof setTimeout> | null = null
  private async put() {
    await answer((await db()).transaction('cards', 'readwrite').objectStore('cards').put({ ...this.card, words: [...this.card.words] }))
    this.saved = true
  }
  /** The words are safe in the journal, or the person threw the dream away */
  forget() { this.gone = true; busy.delete(this.card.id); return this.then(() => forgetKept(this.card.id)) }
  /** It couldn't be written down: from now on it is waiting. Answers whether it is really on the device. */
  async leave(): Promise<boolean> {
    busy.delete(this.card.id)
    if (this.writing) clearTimeout(this.writing)
    this.writing = null
    await this.then(async () => { if (this.card.seconds || this.card.words.some(Boolean)) await this.put() })
    changed()
    return this.saved
  }
}

export async function forgetKept(id: string): Promise<void> {
  const t = (await db()).transaction(['pieces', 'cards'], 'readwrite')
  t.objectStore('cards').delete(id)
  const keys = await answer(t.objectStore('pieces').index('rec').getAllKeys(id))
  keys.forEach(k => t.objectStore('pieces').delete(k))
  await new Promise<void>((resolve, reject) => { t.oncomplete = () => resolve(); t.onerror = () => reject(t.error) })
  changed()
}

/** Everything on this device, for when an account is deleted */
export async function forgetAllKept(): Promise<void> {
  try { for (const c of await answer((await db()).transaction('cards').objectStore('cards').getAll()) as Card[]) await forgetKept(c.id) } catch { /* no storage */ }
}

/** The newest recording of this person that still has no words, or null. Clears away old and empty ones. */
export async function waitingRecording(owner: string): Promise<KeptRecording | null> {
  try {
    const cards = (await answer((await db()).transaction('cards').objectStore('cards').getAll()) as Card[]).filter(c => !busy.has(c.id))
    const stale = cards.filter(c => (c.seconds < TOO_SHORT && !c.words.some(Boolean)) || Date.now() - Date.parse(c.at) > DAYS * 86_400_000)
    for (const c of stale) await forgetKept(c.id)
    const mine = cards.filter(c => (c.owner === owner || c.owner === GUEST) && !stale.includes(c)).sort((a, b) => b.at.localeCompare(a.at))[0]
    if (!mine) return null
    const pieces = await answer((await db()).transaction('pieces').objectStore('pieces').index('rec').getAll(mine.id)) as Piece[]
    const parts: KeptPart[] = []
    for (const n of [...new Set(pieces.map(p => p.part))]) {
      const own = pieces.filter(p => p.part === n)
      parts.push({ audio: new Blob(own.map(p => p.sound), { type: own[0].type }), text: mine.words[n] ?? '' })
    }
    if (!parts.length) parts.push(...mine.words.filter(Boolean).map(text => ({ text })))
    return { id: mine.id, owner: mine.owner, at: mine.at, seconds: mine.seconds, parts }
  } catch { return null }
}

/** Hands the sound to the person as a file: the phone's share sheet, or a download */
export async function saveSoundFile(parts: { audio?: Blob }[], at = new Date()): Promise<void> {
  const day = at.toISOString().slice(0, 10)
  const files = parts.flatMap((p, i) => p.audio ? [new File([p.audio], `dream-${day}${parts.length > 1 ? `-${i + 1}` : ''}.${/mp4/.test(p.audio.type) ? 'm4a' : /ogg/.test(p.audio.type) ? 'ogg' : 'webm'}`, { type: p.audio.type.split(';')[0] })] : [])
  if (!files.length) return
  if (navigator.canShare?.({ files }) && /Android|iPhone|iPad/.test(navigator.userAgent)) {
    try { return await navigator.share({ files }) } catch (err) { if ((err as Error).name === 'AbortError') return }
  }
  for (const f of files) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f); a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  }
}
