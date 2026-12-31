// The dream in the dreamer's own voice, kept with the dream like a voice note (Miki, 31 Dec 2026).
// It stays on the device it was told on: it isn't uploaded anywhere, and it goes when the dream is deleted,
// or when the account is. A dream told in parts (a call came in, the language changed) keeps every part.

export interface DreamVoice { id: string; at: string; seconds: number; parts: Blob[] }
/** As it sits on the device: bytes, because Safari can refuse to store a Blob in IndexedDB */
interface Stored { id: string; at: string; seconds: number; parts: { type: string; bytes: ArrayBuffer }[] }

const listeners = new Set<(id: string) => void>()
const changed = (id: string) => listeners.forEach(f => f(id))
export function onDreamVoiceChange(f: (id: string) => void): () => void { listeners.add(f); return () => { listeners.delete(f) } }

let opened: Promise<IDBDatabase> | null = null
function db(): Promise<IDBDatabase> {
  return opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('dj-dream-voices', 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('voices', { keyPath: 'id' }) }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  }).catch(err => { opened = null; throw err })
}
const answer = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })

/** Only real sound: a part under this many bytes is a recorder that opened and closed */
const EMPTY = 200

/** The sound worth keeping from what was recorded */
export function voiceParts(parts: { audio?: Blob }[]): Blob[] {
  return parts.flatMap(p => (p.audio && p.audio.size > EMPTY ? [p.audio] : []))
}

/** Keeps the recording with its dream. Answers whether it is really on the device. Never throws. */
export async function keepDreamVoice(id: string, parts: Blob[], seconds: number): Promise<boolean> {
  if (!parts.length || typeof indexedDB === 'undefined') return false
  try {
    const voice: Stored = { id, at: new Date().toISOString(), seconds, parts: await Promise.all(parts.map(async p => ({ type: p.type, bytes: await p.arrayBuffer() }))) }
    await answer((await db()).transaction('voices', 'readwrite').objectStore('voices').put(voice))
    changed(id)
    return true
  } catch (err) {
    console.warn('[voice] could not keep the recording:', err)
    return false
  }
}

/** The recording of this dream on this device, or null */
export async function dreamVoice(id: string): Promise<DreamVoice | null> {
  if (typeof indexedDB === 'undefined') return null
  try {
    const v = await answer((await db()).transaction('voices').objectStore('voices').get(id)) as Stored | undefined
    return v ? { ...v, parts: v.parts.map(p => new Blob([p.bytes], { type: p.type })) } : null
  } catch { return null }
}

export async function forgetDreamVoice(id: string): Promise<void> {
  try { await answer((await db()).transaction('voices', 'readwrite').objectStore('voices').delete(id)); changed(id) } catch { /* no storage */ }
}

/** Everything on this device, for when an account is deleted */
export async function forgetAllDreamVoices(): Promise<void> {
  try { await answer((await db()).transaction('voices', 'readwrite').objectStore('voices').clear()) } catch { /* no storage */ }
}
