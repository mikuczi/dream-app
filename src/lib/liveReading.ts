// A reading while it is still being written. The server sends the words as server-sent events
// (backend/liveReading.js); the dream's page shows them as they come.
import { useSyncExternalStore } from 'react'
import type { DreamInterpretation } from '../types/dream'

export interface LiveReading {
  supportNote?: string
  /** The words so far, by lens */
  lenses: Partial<Record<DreamInterpretation['framework'], string>>
}

type ReadingEvent =
  | { supportNote: string }
  | { framework: DreamInterpretation['framework']; more: string }
  | { again: true }
  | { reading: unknown }
  | { error: string }

const now = new Map<string, LiveReading>()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach(l => l())
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

/** What has been written so far for this dream, or undefined. */
export const useLiveReading = (dreamId: string) => useSyncExternalStore(listen, () => now.get(dreamId))

/** Splits a stream of text into the events in it; a half-arrived event waits for the rest. */
export function eventReader() {
  let rest = ''
  return (text: string): ReadingEvent[] => {
    const blocks = (rest + text).split('\n\n')
    rest = blocks.pop() ?? ''
    return blocks.filter(b => b.startsWith('data: ')).map(b => JSON.parse(b.slice(6)))
  }
}

export function addWords(live: LiveReading | undefined, event: ReadingEvent): LiveReading | undefined {
  if ('again' in event) return undefined
  if ('supportNote' in event) return { lenses: {}, ...live, supportNote: event.supportNote }
  if ('framework' in event) {
    const lenses = live?.lenses ?? {}
    return { ...live, lenses: { ...lenses, [event.framework]: (lenses[event.framework] ?? '') + event.more } }
  }
  return live
}

/** Shows the words as they arrive. Resolves to the last event: the whole reading, or why there is none. */
export async function followReading(dreamId: string, body: ReadableStream<Uint8Array>): Promise<{ reading?: unknown; error?: string }> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  const events = eventReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return { error: 'server_error' } // it stopped without a last event
      let live = now.get(dreamId)
      for (const event of events(decoder.decode(value, { stream: true }))) {
        if ('reading' in event || 'error' in event) return event
        live = addWords(live, event)
      }
      if (live === now.get(dreamId)) continue
      if (live) now.set(dreamId, live)
      else now.delete(dreamId)
      tell()
    }
  } finally {
    reader.cancel().catch(() => {})
  }
}

/** The reading is saved with the dream (or didn't come), so the words so far are no longer needed. */
export function endLiveReading(dreamId: string) {
  if (now.delete(dreamId)) tell()
}
