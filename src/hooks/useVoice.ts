import { useCallback, useEffect, useRef, useState } from 'react'
import {
  saveLanguage, savedLanguage, startVoice, VoiceError, voiceLanguages,
  type VoiceLanguage, type VoiceProblem, type VoiceResult, type VoiceSession,
} from '../lib/voice'

export type VoiceState = 'idle' | 'starting' | 'listening' | 'finishing'

/** Endings that say why no words came */
const ENDS: VoiceProblem[] = ['speech_off', 'no_words', 'no_microphone', 'denied']

/** Whoever is listening now. Starting somewhere else on the screen stops them first. */
let listener: (() => void) | null = null

/** One voice recording at a time, with the words so far and the loudness for the visual. */
export function useVoice({ keepAudio = false, onSound }: { keepAudio?: boolean; onSound?: (sound: Blob) => void } = {}) {
  const [state, setState] = useState<VoiceState>('idle')
  const [text, setText] = useState('')
  const [partial, setPartial] = useState('')
  /** Something was said and its words are still being written down */
  const [waiting, setWaiting] = useState(false)
  /** A voice is there but no new words come */
  const [stuck, setStuck] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [problem, setProblem] = useState<VoiceProblem | null>(null)
  /** Why it stopped on its own ("interrupted", "too_long", …) */
  const [ended, setEnded] = useState<string | null>(null)
  const [languages, setLanguages] = useState<VoiceLanguage[]>([])
  const [language, pick] = useState<string>(() => savedLanguage() ?? '')

  /** Current loudness, read by the visual on every frame without re-rendering */
  const level = useRef(0)
  /** When a voice was last heard (performance.now), and the loudest moment so far */
  const heard = useRef({ at: 0, peak: 0 })
  const session = useRef<Promise<VoiceSession> | null>(null)
  const keep = useRef(keepAudio)
  keep.current = keepAudio
  const sound = useRef(onSound)
  sound.current = onSound
  const run = useRef(0)
  /** The words on the screen. If the finished text comes back empty, these are kept. */
  const live = useRef('')

  useEffect(() => {
    void voiceLanguages().then(list => {
      setLanguages(list)
      pick(current => (list.some(l => l.id === current) ? current : list[0].id))
    })
  }, [])

  const cancel = useCallback(() => {
    run.current++
    void session.current?.then(s => s.cancel(), () => {})
    session.current = null
    level.current = 0
    setState('idle'); setText(''); setPartial(''); setWaiting(false); setStuck(false)
  }, [])

  const start = useCallback(async (inLanguage?: string) => {
    if (listener && listener !== cancel) listener()
    listener = cancel
    cancel()
    const id = run.current
    const mine = () => run.current === id
    setState('starting'); setProblem(null); setEnded(null); setSeconds(0)
    heard.current = { at: performance.now(), peak: 0 }
    live.current = ''
    const known = await voiceLanguages()
    if (!mine()) return
    const wanted = inLanguage ?? savedLanguage()
    const opening = startVoice(known.find(l => l.id === wanted)?.id ?? known[0].id, {
      onLevel: (l, s) => {
        if (!mine()) return
        level.current = l
        if (l > 0.25) heard.current.at = performance.now()
        heard.current.peak = Math.max(heard.current.peak, l)
        setSeconds(Math.floor(s))
      },
      onText: (t, p) => { if (mine()) { live.current = `${t} ${p}`.trim(); setText(t); setPartial(p); heard.current.at = performance.now() } },
      onWaiting: w => { if (mine()) setWaiting(w) },
      onStuck: s => { if (mine()) setStuck(s) },
      onSound: s => { if (mine()) sound.current?.(s) },
      onEnded: reason => {
        if (!mine()) return
        setEnded(reason)
        // Nothing was written down before it broke off: say why instead of "Paused"
        if (!live.current && ENDS.includes(reason as VoiceProblem)) setProblem(reason as VoiceProblem)
      },
    }, keep.current)
    session.current = opening
    try {
      const s = await opening
      if (mine()) setState('listening')
      else s.cancel()
    } catch (err) {
      if (!mine()) return
      session.current = null
      setState('idle')
      setProblem(err instanceof VoiceError ? err.problem : 'no_microphone')
    }
  }, [cancel])

  const stop = useCallback(async (): Promise<VoiceResult> => {
    const open = session.current
    if (!open) return { text: '' }
    session.current = null
    run.current++ // late events from this recording no longer change anything
    level.current = 0
    setWaiting(false); setStuck(false)
    setState('finishing')
    const shown = live.current
    try { const r = await (await open).stop(); return { ...r, text: r.text || shown } }
    catch { return { text: shown } }
    finally { setState('idle') }
  }, [])

  const setLanguage = useCallback((id: string) => { saveLanguage(id); pick(id) }, [])

  // Leaving the screen always switches the microphone off
  useEffect(() => () => {
    if (listener === cancel) listener = null
    run.current++
    void session.current?.then(s => s.cancel(), () => {})
    session.current = null
  }, [cancel])

  return { state, text, partial, waiting, stuck, seconds, problem, ended, level, heard, languages, language, setLanguage, start, stop, cancel }
}
