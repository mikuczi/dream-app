// Android gives the microphone's sound to one listener at a time: while the page records, the phone's own speech
// service hears silence and never writes a word (31 Dec 2026: a six minute dream was lost that way). So on Android
// only one of them listens: our server writes the recording down when it can, otherwise the phone's speech service
// works alone and the page doesn't open the microphone at all.

export const isAndroidWeb = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) => /Android/i.test(ua)

/**
 * both: the browser writes the words while the page records (computers, iPhone)
 * server: the page records, our server writes. phone: the phone's speech service alone, no recording.
 */
export function whoWrites({ android, speech, server }: { android: boolean; speech: boolean; server: boolean }): 'both' | 'server' | 'phone' {
  if (!android) return 'both'
  return server || !speech ? 'server' : 'phone'
}

export interface Heard { text: string; final: boolean }

/**
 * The words of one stretch of listening. Some Android phones send every guess as a finished result, each one longer
 * than the last ("I", "I was", "I was in"): a result that carries on from the one before replaces it.
 */
export function joinHeard(results: Heard[]): { settled: string; partial: string } {
  const done: string[] = []
  let partial = ''
  const plain = (s: string) => s.toLowerCase().replace(/[.,!?…]+$/, '')
  for (const r of results) {
    const text = r.text.trim()
    if (!text) continue
    if (!r.final) { partial = `${partial} ${text}`.trim(); continue }
    const last = done[done.length - 1]
    if (last !== undefined && (plain(text) === plain(last) || plain(text).startsWith(`${plain(last)} `))) done[done.length - 1] = text
    else done.push(text)
  }
  return { settled: done.join(' '), partial }
}

/** Wait this long (ms) for a first word before saying that none are coming */
export const NO_WORDS_FOR = 25_000

/** Is the speech service deaf? It heard a voice three times in a row, or listened very long, and wrote nothing. */
export const isDeaf = ({ words, waited, emptyAfterSound }: { words: boolean; waited: number; emptyAfterSound: number }) =>
  emptyAfterSound >= 3 || (!words && waited > NO_WORDS_FOR)
