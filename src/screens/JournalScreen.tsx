import { useState, useMemo } from 'react'
import './JournalScreen.css'
import type { Dream } from '../types/dream'
import { dreamStage, STAGE_LABEL, type DreamStage } from '../utils/dreamStatus'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { NightDoors } from '../components/NightDoors'
import { DoorMark } from '../components/DoorMark'
import { DoorLogo } from '../components/DoorLogo'
import { dreamPicture } from '../lib/analyze'

const VIEW_MODE_KEY = 'dj_journal_view'

interface JournalProps {
  dreams: Dream[]
  /** Dreams whose reading is in progress on this phone */
  readingIds?: Set<string>
  /** Dreams whose picture is being made right now */
  imagingIds?: Set<string>
  /** Dreams whose picture didn't come through, with the reason */
  imageErrors?: Record<string, string>
  onOpenDream: (dream: Dream) => void
  onRecord: () => void
  onSearch: () => void
  onAddSeveral: () => void
}

type Filter = 'all' | 'lucid' | 'recurring'
const FILTERS: Record<Filter, string> = { all: 'All', lucid: 'Lucid', recurring: 'Recurring' }

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

function when(iso: string): string {
  const date = new Date(iso)
  const days = Math.round((midnight(new Date()) - midnight(date)) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return date.toLocaleDateString('en-US', { weekday: 'long' })
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
}

/** How the dream's own picture is doing. Null = nothing to say: it is there, or nobody asked for one. */
type PictureState = 'making' | 'missing' | null

function Picture({ dream, stage, picture }: { dream: Dream; stage: DreamStage | null; picture: PictureState }) {
  // The stock photo would look like a finished picture, so it stays away while the real one is made or missing
  const coming = stage && stage !== 'reading' ? stage !== 'failed' : picture === 'making'
  if (picture || (stage && stage !== 'reading')) return <span className={`jn-pic is-door ${coming ? 'is-making' : ''}`} aria-hidden="true">{coming ? <DoorLogo size={52} /> : <DoorMark size={44} lit={false} />}</span>
  const pic = dreamPicture(dream)
  if (pic) return <span className="jn-pic" style={{ backgroundImage: `url("${pic}")` }} aria-hidden="true" />
  return <span className="jn-pic is-blank" aria-hidden="true"><MoodMark mood={dream.mood} size={24} /></span>
}

function DreamRow({ dream, stage, picture, grid, onOpen }: { dream: Dream; stage: DreamStage | null; picture: PictureState; grid: boolean; onOpen: () => void }) {
  return (
    <button className="jn-dream" onClick={onOpen}>
      <Picture dream={dream} stage={stage} picture={picture} />
      <span className="jn-text">
        <span className="jn-title">{dream.title}</span>
        {!grid && dream.transcript && <span className="jn-excerpt">{dream.transcript}</span>}
        <span className="jn-meta">
          {stage
            ? <span className={stage === 'failed' ? 'is-failed' : 'is-working'} role="status">{STAGE_LABEL[stage]}</span>
            : picture === 'making' ? <span className="is-working" role="status">Making the picture</span>
            : <>{when(dream.createdAt)}{picture === 'missing' && ', no picture yet'}{!grid && dream.source === 'whatsapp' && ', WhatsApp'}</>}
          {dream.visibility !== 'private' && <VisibilityMark who={dream.visibility} size={15} />}
        </span>
      </span>
    </button>
  )
}

/** The journal, inside the You tab */
export function Journal({ dreams, readingIds, imagingIds, imageErrors, onOpenDream, onRecord, onSearch, onAddSeveral }: JournalProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [night,  setNight]  = useState<Date | null>(null)
  const [grid,   setGrid]   = useState(() => localStorage.getItem(VIEW_MODE_KEY) === 'grid')

  const sorted = useMemo(() => [...dreams].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [dreams])
  // A filter only shows up once there is something behind it
  const waiting = new Set([...(imagingIds ?? []), ...Object.keys(imageErrors ?? {})])
  const pictureState = (d: Dream): PictureState =>
    d.imageUrl ? null : imagingIds?.has(d.id) ? 'making' : imageErrors?.[d.id] ? 'missing' : null
  const filters = (Object.keys(FILTERS) as Filter[]).filter(f => f === 'all' || dreams.some(d => d[f]))
  const shown = sorted.filter(d =>
    (filter === 'all' || d[filter]) && (!night || midnight(new Date(d.createdAt)) === night.getTime()))

  if (dreams.length === 0) {
    return (
      <div className="jn-empty">
        <DoorLogo size={72} />
        <h2>No dreams yet.</h2>
        <p>When you wake up, tap the microphone and say what you remember. It will be here.</p>
        <button className="btn-primary" onClick={onRecord}>Record a dream</button>
        <button className="btn-quiet" onClick={onAddSeveral}>Add several from before</button>
      </div>
    )
  }

  return (
    <div className="jn">
      <NightDoors dreams={dreams} waitingIds={waiting} selected={night} onSelect={setNight} />

      <div className="jn-bar">
        {night
          ? <button className="jn-chip is-on" onClick={() => setNight(null)}>
              {night.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              <svg viewBox="0 0 24 24" aria-label="Show all nights"><path d="M7 7l10 10M17 7 7 17" /></svg>
            </button>
          : filters.length > 1
            ? filters.map(f => <button key={f} className={`jn-chip ${filter === f ? 'is-on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{FILTERS[f]}</button>)
            : <span className="jn-count">{dreams.length} {dreams.length === 1 ? 'dream' : 'dreams'}</span>}
        <span className="jn-space" />
        <button className="jn-icon" onClick={onAddSeveral} aria-label="Add several dreams">
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button className="jn-icon" onClick={onSearch} aria-label="Search your dreams">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        </button>
        <button className="jn-icon" onClick={() => { setGrid(!grid); localStorage.setItem(VIEW_MODE_KEY, grid ? 'list' : 'grid') }} aria-label={grid ? 'Show as a list' : 'Show as pictures'}>
          {grid
            ? <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            : <svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="16" rx="1" /><rect x="13.5" y="4" width="6.5" height="16" rx="1" /></svg>}
        </button>
      </div>

      {shown.length === 0
        ? <p className="jn-none">No dreams here.</p>
        : <div className={grid ? 'jn-grid' : 'jn-list'}>
            {shown.map(d => <DreamRow key={d.id} dream={d} grid={grid} stage={dreamStage(d, readingIds)} picture={pictureState(d)} onOpen={() => onOpenDream(d)} />)}
          </div>}
    </div>
  )
}
