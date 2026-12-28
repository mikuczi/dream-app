import { useState, useMemo } from 'react'
import './JournalScreen.css'
import type { Dream } from '../types/dream'
import { dreamStage, STAGE_LABEL, type DreamStage } from '../utils/dreamStatus'
import { MoodMark, VisibilityMark } from '../components/MoodMark'
import { NightDoors } from '../components/NightDoors'
import { DoorMark } from '../components/DoorMark'

const VIEW_MODE_KEY = 'dj_journal_view'

interface JournalProps {
  dreams: Dream[]
  /** Dreams whose reading is in progress on this phone */
  readingIds?: Set<string>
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

function Picture({ dream, stage }: { dream: Dream; stage: DreamStage | null }) {
  if (stage && stage !== 'reading') return <span className={`jn-pic is-pending ${stage === 'failed' ? 'is-failed' : ''}`} aria-hidden="true" />
  if (dream.thumbnailUrl) return <span className="jn-pic" style={{ backgroundImage: `url(${dream.thumbnailUrl})` }} aria-hidden="true" />
  return <span className="jn-pic is-blank" aria-hidden="true"><MoodMark mood={dream.mood} size={24} /></span>
}

function DreamRow({ dream, stage, grid, onOpen }: { dream: Dream; stage: DreamStage | null; grid: boolean; onOpen: () => void }) {
  return (
    <button className="jn-dream" onClick={onOpen}>
      <Picture dream={dream} stage={stage} />
      <span className="jn-text">
        <span className="jn-title">{dream.title}</span>
        {!grid && dream.transcript && <span className="jn-excerpt">{dream.transcript}</span>}
        <span className="jn-meta">
          {stage
            ? <span className={stage === 'failed' ? 'is-failed' : 'is-working'} role="status">{STAGE_LABEL[stage]}</span>
            : <>{when(dream.createdAt)}{!grid && dream.source === 'whatsapp' && ', WhatsApp'}</>}
          {dream.visibility !== 'private' && <VisibilityMark who={dream.visibility} size={15} />}
        </span>
      </span>
    </button>
  )
}

/** The journal, inside the You tab */
export function Journal({ dreams, readingIds, onOpenDream, onRecord, onSearch, onAddSeveral }: JournalProps) {
  const [filter, setFilter] = useState<Filter>('all')
  const [night,  setNight]  = useState<Date | null>(null)
  const [grid,   setGrid]   = useState(() => localStorage.getItem(VIEW_MODE_KEY) === 'grid')

  const sorted = useMemo(() => [...dreams].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [dreams])
  // A filter only shows up once there is something behind it
  const filters = (Object.keys(FILTERS) as Filter[]).filter(f => f === 'all' || dreams.some(d => d[f]))
  const shown = sorted.filter(d =>
    (filter === 'all' || d[filter]) && (!night || midnight(new Date(d.createdAt)) === night.getTime()))

  if (dreams.length === 0) {
    return (
      <div className="jn-empty">
        <DoorMark size={72} />
        <h2>No dreams yet.</h2>
        <p>When you wake up, tap the microphone and say what you remember. It will be here.</p>
        <button className="btn-primary" onClick={onRecord}>Record a dream</button>
        <button className="btn-quiet" onClick={onAddSeveral}>Add several from before</button>
      </div>
    )
  }

  return (
    <div className="jn">
      <NightDoors dreams={dreams} selected={night} onSelect={setNight} />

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
            {shown.map(d => <DreamRow key={d.id} dream={d} grid={grid} stage={dreamStage(d, readingIds)} onOpen={() => onOpenDream(d)} />)}
          </div>}
    </div>
  )
}
