// Live words for browsers that can't write speech down themselves (Brave, Firefox, Arc and others).
// The recording is cut where the person pauses, and each phrase goes to our server while they talk on.

/** iPhone and iPad Safari: its speech service shares the microphone badly with a second recorder */
export const isIOSWeb = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints) =>
  /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && touch > 1)

/** Loudness (0–1) from which it counts as a voice */
export const VOICE = 0.25

/** Is this a good moment to cut? All times in milliseconds. */
export function shouldCut({ age, quiet, spoke }: { age: number; quiet: number; spoke: boolean }): 'send' | 'drop' | null {
  if (!spoke) return age > 3000 ? 'drop' : null // nothing said: start afresh, send nothing
  if (age > 7000) return 'send'
  if (age > 3500) return quiet > 160 ? 'send' : null
  return age > 900 && quiet > 380 ? 'send' : null
}

export interface Pieces {
  /** From now on phrases are sent, also the ones that are waiting. Until then they stay on the device. */
  send: () => void
  /** Sends the last phrase and waits for the words that are still on their way */
  finish: (patience: number) => Promise<void>
  cancel: () => void
}

export function recordPieces(
  stream: MediaStream,
  loudness: () => number,
  writeDown: (audio: Blob) => Promise<string | null>,
  /** All words so far, in order, and whether more are on their way */
  onWords: (text: string, waiting: boolean) => void,
): Pieces {
  let sending = false, over = false
  const waiting: Blob[] = []
  const words: (string | null | undefined)[] = [] // undefined = still on its way
  const jobs: Promise<void>[] = []

  const report = () => {
    if (over) return
    const gap = words.indexOf(undefined)
    onWords((gap < 0 ? words : words.slice(0, gap)).filter(Boolean).join(' '), gap >= 0)
  }
  const hand = (audio: Blob) => {
    if (!sending) { waiting.push(audio); return }
    const i = words.push(undefined) - 1
    report()
    jobs.push(writeDown(audio).catch(() => null).then(text => { words[i] = text; report() }))
  }

  interface Piece { recorder: MediaRecorder; keep: boolean; done: Promise<void> }
  let began = 0, spoke = false, loudAt = 0
  const begin = (): Piece => {
    const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 })
    const chunks: Blob[] = []
    const piece: Piece = { recorder, keep: false, done: Promise.resolve() }
    piece.done = new Promise<void>(resolve => {
      recorder.ondataavailable = e => chunks.push(e.data)
      recorder.onstop = () => { if (piece.keep && !over) hand(new Blob(chunks, { type: recorder.mimeType })); resolve() }
    })
    recorder.start()
    began = loudAt = performance.now(); spoke = false
    return piece
  }
  const end = (piece: Piece, keep: boolean) => {
    if (piece.recorder.state === 'inactive') return Promise.resolve()
    piece.keep = keep
    piece.recorder.stop()
    return piece.done
  }

  let current = begin()
  const timer = setInterval(() => {
    const now = performance.now()
    if (loudness() > VOICE) { spoke = true; loudAt = now }
    const cut = shouldCut({ age: now - began, quiet: now - loudAt, spoke })
    if (!cut || !stream.active) return
    const before = current
    current = begin() // the next one runs before this one stops, so no sound falls in between
    void end(before, cut === 'send')
  }, 60)

  return {
    send() { if (sending || over) return; sending = true; waiting.splice(0).forEach(hand) },
    async finish(patience) {
      clearInterval(timer)
      await end(current, spoke)
      await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, patience))])
      over = true
    },
    cancel() { over = true; clearInterval(timer); void end(current, false) },
  }
}
