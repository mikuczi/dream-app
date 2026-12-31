import { useEffect, useMemo, useRef, useState } from 'react'
import './VoiceNote.css'
import { dreamVoice, onDreamVoiceChange, type DreamVoice } from '../lib/dreamVoice'
import { haptic } from '../lib/haptics'
import { t } from '../lib/i18n'

const BARS = 36
const SPEEDS = [1, 1.5, 2]
const clock = (s: number) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` }

/** How loud each stretch of the recording is, 0…1, and how long each part really lasts */
async function listenThrough(parts: Blob[], fallback: number): Promise<{ bars: number[]; lengths: number[] }> {
  const even = parts.map(() => fallback / Math.max(parts.length, 1))
  try {
    const w = window as unknown as { webkitAudioContext?: typeof AudioContext }
    const Context = window.AudioContext ?? w.webkitAudioContext
    if (!Context) throw new Error('no audio context')
    const context = new Context()
    const decoded = await Promise.all(parts.map(async p => {
      const bytes = await p.arrayBuffer()
      return new Promise<AudioBuffer>((resolve, reject) => context.decodeAudioData(bytes, resolve, reject))
    }))
    void context.close()
    const lengths = decoded.map(b => b.duration)
    const total = lengths.reduce((a, b) => a + b, 0)
    const bars: number[] = []
    for (let i = 0; i < BARS; i++) {
      // Find the part and the stretch inside it for this bar
      let at = (i / BARS) * total, k = 0
      while (k < decoded.length - 1 && at > lengths[k]) { at -= lengths[k]; k++ }
      const b = decoded[k], data = b.getChannelData(0)
      const from = Math.floor((at / b.duration) * data.length), size = Math.max(1, Math.floor(data.length * (total / BARS) / b.duration))
      let sum = 0, n = 0
      for (let j = from; j < Math.min(from + size, data.length); j += 16) { sum += data[j] * data[j]; n++ }
      bars.push(n ? Math.sqrt(sum / n) : 0)
    }
    const top = Math.max(...bars, 1e-4)
    return { bars: bars.map(v => Math.max(0.12, Math.min(1, v / top))), lengths: total > 0 ? lengths : even }
  } catch {
    // Can't be read here: quiet, even bars, and the length the recorder counted
    return { bars: Array.from({ length: BARS }, (_, i) => 0.3 + 0.25 * Math.abs(Math.sin(i * 1.7))), lengths: even }
  }
}

/**
 * The dream in their own voice, like a voice note: play, pause, tap or drag along it, and a faster speed.
 * Shows nothing when this device has no recording of the dream; says where it is when another device has it.
 */
export function VoiceNote({ dreamId, kept }: { dreamId: string; kept?: boolean }) {
  const [voice, setVoice] = useState<DreamVoice | null | undefined>(undefined)
  const [shape, setShape] = useState<{ bars: number[]; lengths: number[] } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [part, setPart] = useState(0)
  const [inPart, setInPart] = useState(0)
  const [speed, setSpeed] = useState(1)
  const audio = useRef<HTMLAudioElement | null>(null)
  const track = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    const load = () => void dreamVoice(dreamId).then(v => { if (live) setVoice(v) })
    load()
    const off = onDreamVoiceChange(id => { if (id === dreamId) load() })
    return () => { live = false; off() }
  }, [dreamId])

  useEffect(() => {
    setShape(null)
    if (!voice) return
    let live = true
    void listenThrough(voice.parts, voice.seconds).then(s => { if (live) setShape(s) })
    return () => { live = false }
  }, [voice])

  const urls = useMemo(() => voice?.parts.map(p => URL.createObjectURL(p)) ?? [], [voice])
  useEffect(() => () => urls.forEach(u => URL.revokeObjectURL(u)), [urls])

  // One player for all the parts, one after another
  useEffect(() => {
    if (!urls.length) return
    const a = new Audio()
    a.preload = 'auto'
    audio.current = a
    return () => { a.pause(); a.removeAttribute('src'); audio.current = null }
  }, [urls])

  const lengths = shape?.lengths ?? []
  const total = lengths.reduce((a, b) => a + b, 0) || voice?.seconds || 0
  const before = lengths.slice(0, part).reduce((a, b) => a + b, 0)
  const now = Math.min(before + inPart, total)
  const done = total ? now / total : 0

  useEffect(() => {
    const a = audio.current
    if (!a) return
    const tick = () => setInPart(a.currentTime)
    const ended = () => {
      if (part < urls.length - 1) { setPart(part + 1); setInPart(0); open(part + 1, 0, true) }
      else { setPlaying(false); setPart(0); setInPart(0); open(0, 0, false) }
    }
    a.addEventListener('timeupdate', tick)
    a.addEventListener('ended', ended)
    return () => { a.removeEventListener('timeupdate', tick); a.removeEventListener('ended', ended) }
  })

  /** Loads one part at a point in it, and plays it if asked */
  function open(k: number, at: number, play: boolean) {
    const a = audio.current
    if (!a) return
    const go = () => {
      try { a.currentTime = at } catch { /* not seekable yet */ }
      a.playbackRate = speed
      if (play) void a.play().catch(() => setPlaying(false))
    }
    if (a.src !== urls[k]) { a.src = urls[k]; a.addEventListener('loadedmetadata', go, { once: true }); a.load() }
    else go()
  }

  function toggle() {
    const a = audio.current
    if (!a) return
    haptic('light')
    if (playing) { a.pause(); setPlaying(false); return }
    setPlaying(true)
    open(part, inPart, true)
  }

  /** A tap or a drag along the bars */
  function seek(clientX: number) {
    const box = track.current?.getBoundingClientRect()
    if (!box || !total) return
    let at = Math.min(Math.max((clientX - box.left) / box.width, 0), 0.999) * total, k = 0
    while (k < lengths.length - 1 && at > lengths[k]) { at -= lengths[k]; k++ }
    setPart(k); setInPart(at)
    open(k, at, playing)
  }

  function nextSpeed() {
    haptic('selection')
    const s = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    setSpeed(s)
    if (audio.current) audio.current.playbackRate = s
  }

  if (voice === undefined) return null
  if (!voice) return kept ? <span className="voice-note-elsewhere">{t('The recording is on the device you told it on.')}</span> : null

  const bars = shape?.bars ?? Array.from({ length: BARS }, () => 0.2)
  return (
    <div className={`voice-note ${playing ? 'is-playing' : ''}`}>
      <button className="voice-note-play" onClick={toggle} aria-label={playing ? t('Pause') : t('Listen to your dream')}>
        {playing
          ? <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.6" height="12" rx="1.2" /><rect x="9.4" y="2" width="3.6" height="12" rx="1.2" /></svg>
          : <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4.5 2.4v11.2a.9.9 0 0 0 1.37.77l9.06-5.6a.9.9 0 0 0 0-1.54L5.87 1.63A.9.9 0 0 0 4.5 2.4z" /></svg>}
      </button>
      <div className="voice-note-track" ref={track} role="slider" tabIndex={0}
        aria-label={t('Your dream, in your voice')} aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(now)} aria-valuetext={`${clock(now)} / ${clock(total)}`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); seek(e.clientX) }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e.clientX) }}
        onKeyDown={e => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          const box = track.current?.getBoundingClientRect()
          if (box && total) seek(box.left + box.width * Math.min(Math.max(done + (e.key === 'ArrowRight' ? 5 : -5) / total, 0), 1))
        }}>
        {bars.map((h, i) => <span key={i} className={i / BARS < done ? 'is-heard' : ''} style={{ height: `${Math.round(h * 100)}%` }} />)}
      </div>
      <span className="voice-note-time">{clock(playing || now > 0 ? now : total)}</span>
      <button className="voice-note-speed" onClick={nextSpeed} aria-label={t('Speed {n}×', { n: speed })}>{speed}×</button>
    </div>
  )
}
