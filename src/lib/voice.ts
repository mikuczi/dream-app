// Recording a voice. On the iPhone this is the app's own recorder (ios/App/App/DreamVoicePlugin.swift):
// it keeps the audio, says how loud the voice is, and writes the words down live with the best
// speech model the phone has. In a browser it uses what the browser offers.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface VoiceLanguage { id: string; label: string }
export interface VoiceResult { text: string; audio?: Blob }
/**
 * denied: the person or the browser said no to the microphone
 * no_microphone: there is none, or it went away
 * busy: another app or tab holds the microphone
 * unsupported: the browser can't turn speech into words (Firefox, old browsers)
 * speech_off: it could, but its speech service is switched off or blocked (Brave, Safari with Siri
 *   and Dictation off)
 * in_app: opened inside Instagram, Facebook, TikTok… whose built-in browser keeps the microphone
 * insecure: not on https, so no browser will hand out the microphone
 */
export type VoiceProblem = 'denied' | 'no_microphone' | 'busy' | 'unsupported' | 'speech_off' | 'in_app' | 'insecure'

/** The app whose built-in browser this is (Instagram, Facebook…), or null in a real browser. */
export function inAppBrowser(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string | null {
  if (/Instagram/i.test(ua)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return /Messenger/i.test(ua) ? 'Messenger' : 'Facebook'
  if (/musical_ly|BytedanceWebview|TikTok|trill_/i.test(ua)) return 'TikTok'
  if (/LinkedInApp/i.test(ua)) return 'LinkedIn'
  if (/Snapchat/i.test(ua)) return 'Snapchat'
  if (/\bLine\//i.test(ua)) return 'LINE'
  if (/Twitter|XApp\//i.test(ua)) return 'X'
  if (/Threads/i.test(ua)) return 'Threads'
  if (/; wv\)/.test(ua)) return 'this app'
  return null
}

/** The first type this browser can record: Safari only does mp4, Firefox prefers ogg. */
export function recordingType(can: (t: string) => boolean): string | undefined {
  return ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'].find(t => {
    try { return can(t) } catch { return false }
  })
}

/** What a failed getUserMedia means for the person. */
export function micProblem(name: string | undefined, inApp: boolean): VoiceProblem {
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return inApp ? 'in_app' : 'denied'
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'busy'
  return inApp ? 'in_app' : 'no_microphone'
}

/** What a speech recognition error means for the person, or null when it can be ignored. */
export function speechProblem(error: string): VoiceProblem | null {
  if (error === 'not-allowed') return 'denied'
  if (error === 'service-not-allowed' || error === 'network' || error === 'language-not-supported') return 'speech_off'
  if (error === 'audio-capture') return 'no_microphone'
  return null // no-speech, aborted: normal pauses
}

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
  onstart: (() => void) | null
  start(): void; stop(): void; abort(): void
}

async function startBrowser(language: string, events: VoiceEvents, keepAudio: boolean): Promise<VoiceSession> {
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition
    webkitAudioContext?: typeof AudioContext
  }
  const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition
  const inApp = inAppBrowser() !== null
  if (!window.isSecureContext) throw new VoiceError('insecure')
  if (!navigator.mediaDevices?.getUserMedia) throw new VoiceError(inApp ? 'in_app' : 'unsupported')
  // Without speech recognition nothing would be written down: say so before asking for the microphone
  if (!Recognition) throw new VoiceError(inApp ? 'in_app' : 'unsupported')

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch (err) {
    const name = (err as DOMException).name
    // Some older browsers refuse the clean-up settings; plain audio is fine
    if (name === 'OverconstrainedError' || name === 'TypeError') {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) }
      catch (again) { throw new VoiceError(micProblem((again as DOMException).name, inApp)) }
    } else throw new VoiceError(micProblem(name, inApp))
  }

  let live = true
  const began = performance.now()
  const Context = window.AudioContext ?? w.webkitAudioContext!
  const context = new Context()
  // Safari can start it paused, and then the meter would read silence
  if (context.state === 'suspended') void context.resume().catch(() => {})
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
  let recorder: MediaRecorder | null = null
  if (keepAudio && typeof MediaRecorder !== 'undefined') {
    // Safari has no webm and older Safari throws on a type it doesn't know: ask before choosing
    const mimeType = recordingType(t => MediaRecorder.isTypeSupported?.(t) ?? false)
    try { recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32_000, ...(mimeType ? { mimeType } : {}) }) }
    catch { try { recorder = new MediaRecorder(stream) } catch { recorder = null } }
  }
  if (recorder) { recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }; recorder.start(1000) }

  // The browser ends recognition after a pause. Start it again and keep the words so far.
  let settled = '', partial = '', recognition: BrowserRecognition | null = null, quickEnds = 0
  let onFinished: (() => void) | null = null
  /** Answers once recognition has really started, or with what stopped it */
  let firstStart: ((problem: VoiceProblem | null) => void) | null = null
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
    r.onstart = () => { firstStart?.(null); firstStart = null }
    r.onerror = e => {
      const problem = speechProblem(e.error)
      if (!problem) return
      quickEnds = 99 // starting again would fail the same way
      if (firstStart) { firstStart(problem); firstStart = null }
      else if (live) events.onEnded('speech_off')
    }
    r.onend = () => {
      settled = `${settled} ${partial}`.trim(); partial = ''
      if (onFinished) return onFinished()
      quickEnds = performance.now() - startedAt < 400 ? quickEnds + 1 : 0
      if (live && quickEnds < 5) listen()
      else if (live && quickEnds < 99) {
        if (firstStart) { firstStart('speech_off'); firstStart = null }
        else events.onEnded('speech_off')
      }
    }
    recognition = r
    try { r.start() } catch { firstStart?.('speech_off'); firstStart = null }
  }

  const close = () => {
    live = false
    clearInterval(meter)
    stream.getTracks().forEach(t => t.stop())
    void context.close()
  }

  // Brave and Safari with Siri off have the API but no service behind it: they fail right away.
  // Wait for the start (or that failure) so the person sees why, instead of rings and no words.
  const problem = await new Promise<VoiceProblem | null>(resolve => {
    firstStart = resolve
    listen()
    setTimeout(() => { firstStart?.(null); firstStart = null }, 3000)
  })
  if (problem) {
    live = false
    const opened = recognition as BrowserRecognition | null
    opened?.abort()
    if (recorder?.state === 'recording') recorder.stop()
    close()
    throw new VoiceError(problem)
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
