// Recording a voice. On the iPhone this is the app's own recorder (ios/App/App/DreamVoicePlugin.swift):
// it keeps the audio, says how loud the voice is, and writes the words down live with the best
// speech model the phone has. In a browser it uses what the browser offers.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface VoiceLanguage { id: string; label: string }
export interface VoiceResult { text: string; audio?: Blob }
export type VoiceProblem = 'denied' | 'no_microphone' | 'unsupported'

export interface VoiceEvents {
  /** 0 silence … 1 loud, about 20 times a second */
  onLevel: (level: number, seconds: number) => void
  /** Words that are settled, and the ones still being worked out */
  onText: (text: string, partial: string) => void
  /** The recording can't go on: a phone call, the microphone went away, or it got too long */
  onEnded: (reason: string) => void
}

export interface VoiceSession {
  stop: () => Promise<VoiceResult>
  cancel: () => void
}

export class VoiceError extends Error {
  constructor(public problem: VoiceProblem) { super(problem) }
}

interface DreamVoicePlugin {
  languages(): Promise<{ languages: VoiceLanguage[] }>
  start(o: { language: string; keepAudio: boolean }): Promise<{ engine: string; language: string }>
  stop(): Promise<{ text: string; seconds: number; audio?: string; mimeType?: string }>
  cancel(): Promise<void>
  openSettings(): Promise<void>
  addListener(event: 'level', fn: (e: { level: number; seconds: number }) => void): Promise<PluginListenerHandle>
  addListener(event: 'text', fn: (e: { text: string; partial: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'ended', fn: (e: { reason: string }) => void): Promise<PluginListenerHandle>
}
const Native = registerPlugin<DreamVoicePlugin>('DreamVoice')
const NATIVE = Capacitor.isNativePlatform()

// ── Languages ───────────────────────────────────────────────
const KEY_LANGUAGE = 'dj_voice_language'
let languagesOnce: Promise<VoiceLanguage[]> | null = null

/** The languages set on this phone, best first. */
export function voiceLanguages(): Promise<VoiceLanguage[]> {
  return languagesOnce ??= (NATIVE
    ? Native.languages().then(r => r.languages)
    : Promise.resolve(browserLanguages())
  ).then(l => (l.length ? l : [{ id: 'en-US', label: 'English' }]))
    .catch(() => [{ id: 'en-US', label: 'English' }])
}

function browserLanguages(): VoiceLanguage[] {
  const seen = new Set<string>()
  return (navigator.languages ?? [navigator.language]).flatMap(id => {
    const code = id.split('-')[0]
    if (seen.has(code)) return []
    seen.add(code)
    const label = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
    return [{ id: id.includes('-') ? id : code === 'en' ? 'en-US' : `${code}-${code.toUpperCase()}`, label: label[0].toUpperCase() + label.slice(1) }]
  })
}

export const savedLanguage = () => localStorage.getItem(KEY_LANGUAGE)
export const saveLanguage = (id: string) => localStorage.setItem(KEY_LANGUAGE, id)

/** Straight to this app's page in the iPhone's Settings, where the microphone is switched on. */
export const canOpenSettings = NATIVE
export const openPhoneSettings = () => { void Native.openSettings().catch(() => {}) }

// ── Recording ───────────────────────────────────────────────
export function startVoice(language: string, events: VoiceEvents, keepAudio: boolean): Promise<VoiceSession> {
  return NATIVE ? startNative(language, events, keepAudio) : startBrowser(language, events, keepAudio)
}

// The phone has one microphone, so a newer recording replaces an older one. An older session that is
// closed late must not switch the newer one off.
let newest = 0

async function startNative(language: string, events: VoiceEvents, keepAudio: boolean): Promise<VoiceSession> {
  const id = ++newest
  let live = true
  const handles = await Promise.all([
    Native.addListener('level', e => { if (live) events.onLevel(e.level, e.seconds) }),
    Native.addListener('text', e => { if (live) events.onText(e.text, e.partial) }),
    Native.addListener('ended', e => { if (live) events.onEnded(e.reason) }),
  ])
  const close = () => { live = false; handles.forEach(h => void h.remove()) }

  // The call answers once the speech model is ready, but the microphone is on well before that.
  // Sound arriving is what counts as started.
  try {
    await new Promise<void>((resolve, reject) => {
      const onFirstSound = Native.addListener('level', () => { resolve(); void onFirstSound.then(h => h.remove()) })
      Native.start({ language, keepAudio }).then(() => resolve(), reject)
    })
  } catch (err) {
    close()
    throw new VoiceError((err as { code?: string }).code === 'mic_denied' ? 'denied' : 'no_microphone')
  }

  return {
    async stop() {
      if (id !== newest) { close(); return { text: '' } }
      const r = await Native.stop().finally(close)
      if (!r.audio) return { text: r.text }
      const bytes = Uint8Array.from(atob(r.audio), c => c.charCodeAt(0))
      return { text: r.text, audio: new Blob([bytes], { type: r.mimeType ?? 'audio/mp4' }) }
    },
    cancel() { close(); if (id === newest) void Native.cancel().catch(() => {}) },
  }
}

// The Web Speech API isn't in TypeScript's DOM types.
interface BrowserRecognition {
  continuous: boolean; interimResults: boolean; lang: string
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void; stop(): void; abort(): void
}

async function startBrowser(language: string, events: VoiceEvents, keepAudio: boolean): Promise<VoiceSession> {
  const w = window as unknown as { SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition }
  const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!navigator.mediaDevices?.getUserMedia || !Recognition) throw new VoiceError('unsupported')

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch (err) {
    throw new VoiceError((err as DOMException).name === 'NotAllowedError' ? 'denied' : 'no_microphone')
  }

  let live = true
  const began = performance.now()
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 1024
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  const meter = setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    const rms = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
    const db = 20 * Math.log10(Math.max(rms, 1e-5))
    events.onLevel(Math.min(Math.max((db + 52) / 40, 0), 1), (performance.now() - began) / 1000)
  }, 50)

  const chunks: Blob[] = []
  const recorder = keepAudio && typeof MediaRecorder !== 'undefined' ? new MediaRecorder(stream, { audioBitsPerSecond: 32_000 }) : null
  if (recorder) { recorder.ondataavailable = e => chunks.push(e.data); recorder.start(1000) }

  // The browser ends recognition after a pause. Start it again and keep the words so far.
  let settled = '', partial = '', recognition: BrowserRecognition | null = null, quickEnds = 0
  let onFinished: (() => void) | null = null
  const listen = () => {
    const r = new Recognition()
    const startedAt = performance.now()
    r.continuous = true; r.interimResults = true; r.lang = language
    r.onresult = e => {
      partial = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const words = e.results[i][0].transcript.trim()
        if (e.results[i].isFinal) settled = `${settled} ${words}`.trim()
        else partial = `${partial} ${words}`.trim()
      }
      if (live) events.onText(settled, partial)
    }
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') quickEnds = 99 }
    r.onend = () => {
      settled = `${settled} ${partial}`.trim(); partial = ''
      if (onFinished) return onFinished()
      quickEnds = performance.now() - startedAt < 400 ? quickEnds + 1 : 0
      if (live && quickEnds < 5) listen()
    }
    recognition = r
    r.start()
  }
  listen()

  const close = () => {
    live = false
    clearInterval(meter)
    stream.getTracks().forEach(t => t.stop())
    void context.close()
  }
  return {
    async stop() {
      live = false
      await new Promise<void>(resolve => { onFinished = resolve; recognition?.stop(); setTimeout(resolve, 1500) })
      const audio = recorder && await new Promise<Blob>(resolve => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }))
        recorder.stop()
      })
      close()
      return { text: `${settled} ${partial}`.trim(), audio: audio ?? undefined }
    },
    cancel() { live = false; onFinished = () => {}; recognition?.abort(); if (recorder?.state === 'recording') recorder.stop(); close() },
  }
}
