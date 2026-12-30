import { useState, useMemo, useCallback, type CSSProperties } from 'react'
import './DreamConstellationScreen.css'
import type { Dream } from '../types/dream'
import { buildConstellation, type DreamNode } from '../utils/dreamConstellation'
import { MoodMark } from '../components/MoodMark'
import { DoorMark } from '../components/DoorMark'
import { whenTold } from '../lib/reading'
import { t, plural } from '../lib/i18n'

interface DreamConstellationScreenProps {
  dreams: Dream[]
  onOpenDream: (dreamId: string) => void
  onBack: () => void
}

type Timeframe = '7d' | '30d' | 'all'

const TIMES: { id: Timeframe; label: string }[] = [
  { id: 'all', label: 'All time' }, { id: '30d', label: '30 days' }, { id: '7d', label: '7 days' },
]
const ALL_MOODS = ['peaceful', 'joyful', 'anxious', 'scary', 'strange'] as const
// The same words Patterns uses for each feeling
const MOOD_WORD: Record<string, string> = { peaceful: 'Peaceful', joyful: 'Joyful', anxious: 'Uneasy', scary: 'Frightening', strange: 'Strange' }

const wait = (ms: number) => ({ '--d': `${ms}ms` } as CSSProperties)
const andList = (w: string[]) => (w.length < 2 ? w[0] ?? '' : `${w.slice(0, -1).join(', ')} ${t('and')} ${w[w.length - 1]}`)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Every dream is a small door: taller when it shares more with the others */
function doorSize(n: DreamNode) {
  const h = 20 + Math.min(n.connectionCount * 4, 24)
  return { w: h * 0.4, h }
}

export function DreamConstellationScreen({ dreams, onOpenDream, onBack }: DreamConstellationScreenProps) {
  const [timeframe,   setTimeframe]   = useState<Timeframe>('all')
  const [moodFilter,  setMoodFilter]  = useState<string | null>(null)
  const [selectedNode, setSelectedNode] = useState<DreamNode | null>(null)

  const filtered = useMemo(() => {
    let ds = [...dreams].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    if (timeframe !== 'all') {
      const cutoff = Date.now() - (timeframe === '7d' ? 7 : 30) * 86400_000
      ds = ds.filter(d => new Date(d.createdAt).getTime() > cutoff)
    }
    if (moodFilter) ds = ds.filter(d => d.mood === moodFilter)
    return ds
  }, [dreams, timeframe, moodFilter])

  const { nodes, edges } = useMemo(() => buildConstellation(filtered), [filtered])

  const nodeMap = useMemo(() => {
    const m: Record<string, DreamNode> = {}
    nodes.forEach(n => { m[n.id] = n })
    return m
  }, [nodes])

  // The picture that comes back most often on this map, for the headline
  const returning = useMemo(() => {
    const count = new Map<string, number>()
    nodes.forEach(n => new Set(n.tags.map(t => t.toLowerCase())).forEach(t => count.set(t, (count.get(t) ?? 0) + 1)))
    const [tag, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
    return n >= 2 ? { tag, n } : null
  }, [nodes])

  // Names only for the most connected few, so the map stays quiet
  const named = useMemo(() => new Set(
    [...nodes].filter(n => n.connectionCount >= 2).sort((a, b) => b.connectionCount - a.connectionCount).slice(0, 3).map(n => n.id),
  ), [nodes])

  const related = useMemo(() => {
    const s = new Set<string>()
    if (selectedNode) edges.forEach(e => {
      if (e.fromId === selectedNode.id) s.add(e.toId)
      if (e.toId === selectedNode.id) s.add(e.fromId)
    })
    return s
  }, [edges, selectedNode])

  const handleNodeClick = useCallback((n: DreamNode) => {
    setSelectedNode(prev => prev?.id === n.id ? null : n)
  }, [])

  function handleSvgClick(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget
    const ctm = svg.getScreenCTM()
    if (!ctm) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    const hit = nodes.find(n => {
      const dx = n.x - p.x, dy = n.y - p.y
      return Math.sqrt(dx * dx + dy * dy) <= doorSize(n).h / 2 + 16
    })
    setSelectedNode(hit ?? null)
  }

  function handleOpenSelected() {
    if (!selectedNode) return
    const dream = dreams.find(d => d.id === selectedNode.id)
    if (dream) onOpenDream(selectedNode.id)
    setSelectedNode(null)
  }

  const edgeCount = edges.filter(e => e.weight >= 1).length
  const lucid = nodes.some(n => n.isLucid)

  const sharedTags = selectedNode ? edges
    .filter(e => e.fromId === selectedNode.id || e.toId === selectedNode.id)
    .flatMap(e => e.reasons)
    .filter((v, i, a) => a.indexOf(v) === i && selectedNode.tags.includes(v))
    .slice(0, 4) : []
  const otherTags = selectedNode ? selectedNode.tags.filter(tag => !sharedTags.includes(tag)).slice(0, 6) : []

  const shares = (() => {
    if (!selectedNode) return ''
    const n = selectedNode.connectionCount
    const tags = sharedTags
    if (tags.length) return plural(n, 'Shares {tags} with one other dream.', 'Shares {tags} with {n} other dreams.', { tags: andList(tags) })
    if (n > 0) return plural(n, 'Felt like one other dream.', 'Felt like {n} other dreams.')
    return t('Shares nothing with the others yet.')
  })()

  return (
    <div className="cs-screen">
      <button className="cs-back glass glass-circle" onClick={onBack} aria-label={t('Back')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
      </button>

      <header className="cs-head">
        <p className="cs-eyebrow rise">{t('Dream map')}</p>
        <h1 className="cs-title rise" style={wait(60)}>
          {returning ? t('{what} keeps coming back.', { what: capital(returning.tag) }) : t('Dreams that share a picture.')}
        </h1>
        <p className="cs-lede rise" style={wait(120)}>
          {nodes.length === 0 ? t('Nothing on the map yet.')
            : `${plural(nodes.length, '{n} dream', '{n} dreams')}, ${plural(edgeCount, '{n} link between them.', '{n} links between them.')}`}
        </p>
      </header>

      <div className="cs-filters rise" style={wait(180)}>
        <div className="cs-chips" role="group" aria-label={t('When')}>
          {TIMES.map(time => (
            <button key={time.id} className={`cs-chip ${timeframe === time.id ? 'is-on' : ''}`} aria-pressed={timeframe === time.id}
              onClick={() => { setTimeframe(time.id); setSelectedNode(null) }}>
              {t(time.label)}
            </button>
          ))}
        </div>
        <div className="cs-chips cs-chips-scroll" role="group" aria-label={t('How it felt')}>
          {ALL_MOODS.map(m => {
            const on = moodFilter === m
            return (
              <button key={m} className={`cs-chip ${on ? 'is-on' : ''}`} aria-pressed={on}
                onClick={() => { setMoodFilter(on ? null : m); setSelectedNode(null) }}>
                <MoodMark mood={m} size={18} />{t(MOOD_WORD[m])}
              </button>
            )
          })}
        </div>
      </div>

      <div className="cs-canvas-wrap">
        {nodes.length === 0 ? (
          <div className="cs-empty rise">
            <DoorMark size={84} lit={false} />
            <p className="cs-empty-title">{t('No dreams here.')}</p>
            <p className="cs-empty-sub">
              {dreams.length === 0
                ? t('Tell a few dreams. The ones that share a picture find each other here.')
                : t('Nothing for this time and feeling. Try a longer time or another feeling.')}
            </p>
          </div>
        ) : (
          <svg className="cs-canvas" style={{ '--lift': `${selectedNode ? Math.max(0, (selectedNode.y - 330) / 8) : 0}%` } as CSSProperties} viewBox="0 0 800 800" onClick={handleSvgClick} role="img" aria-label={t('Your dreams as doors, joined by the pictures they share')}>
            <defs>
              <linearGradient id="cs-floor-light" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--lamp)" stopOpacity="0.4" />
                <stop offset="1" stopColor="var(--lamp)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {edges.map((e, i) => {
              const a = nodeMap[e.fromId]
              const b = nodeMap[e.toId]
              if (!a || !b) return null
              const lit = selectedNode?.id === e.fromId || selectedNode?.id === e.toId
              return (
                <line
                  key={e.id}
                  className={`cs-edge ${lit ? 'is-lit' : ''} ${selectedNode && !lit ? 'is-dim' : ''} ${e.weight < 1 ? 'is-faint' : ''}`}
                  style={wait(420 + i * 8)}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  strokeWidth={e.weight >= 2 ? 2.6 : 1.8}
                />
              )
            })}

            {nodes.map((n, i) => {
              const { w, h } = doorSize(n)
              const isSelected = selectedNode?.id === n.id
              const dim = selectedNode && !isSelected && !related.has(n.id)
              const showName = isSelected || (selectedNode ? related.has(n.id) : named.has(n.id))
              return (
                <g
                  key={n.id}
                  data-node={n.id}
                  className={`cs-node ${n.connectionCount > 0 ? 'is-lit' : ''} ${isSelected ? 'is-picked' : ''} ${dim ? 'is-dim' : ''}`}
                  style={wait(260 + i * 40)}
                  onClick={ev => { ev.stopPropagation(); handleNodeClick(n) }}
                >
                  <circle cx={n.x} cy={n.y} r={h / 2 + 16} fill="transparent" />
                  {/* Light falling on the floor, only under the chosen door */}
                  <path className="cs-floor" d={`M${n.x - w / 2} ${n.y + h / 2}L${n.x + w / 2} ${n.y + h / 2}L${n.x + w * 1.6} ${n.y + h / 2 + h * 0.5}L${n.x - w * 1.6} ${n.y + h / 2 + h * 0.5}Z`} />
                  <rect className="cs-door" x={n.x - w / 2} y={n.y - h / 2} width={w} height={h} rx={3} />
                  {n.isLucid && <circle className="cs-lucid" cx={n.x} cy={n.y - h / 2 - 10} r={4} />}
                  {showName && (
                    <text className="cs-label" x={n.x < 200 ? n.x - w / 2 : n.x > 600 ? n.x + w / 2 : n.x} y={n.y + h / 2 + (isSelected ? h * 0.5 + 30 : 32)}
                      textAnchor={n.x < 200 ? 'start' : n.x > 600 ? 'end' : 'middle'}>
                      {n.title.length > 22 ? n.title.slice(0, 20).trimEnd() + '…' : n.title}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
      </div>

      {nodes.length > 0 && (
        <div className="cs-key rise" style={wait(240)}>
          <span><i className="cs-key-door is-lit" />{t('Shares a picture')}</span>
          <span><i className="cs-key-door" />{t('On its own')}</span>
          {lucid && <span><i className="cs-key-dot" />{t('Lucid')}</span>}
        </div>
      )}

      {selectedNode && (
        <div className="cs-sheet" key={selectedNode.id} role="dialog" aria-label={selectedNode.title}>
          <p className="cs-sheet-when">
            {whenTold(selectedNode.createdAt)}
            {selectedNode.mood && <span><MoodMark mood={selectedNode.mood} size={16} />{MOOD_WORD[selectedNode.mood] ? t(MOOD_WORD[selectedNode.mood]) : capital(selectedNode.mood)}</span>}
            {selectedNode.isLucid && <span>{t('Lucid')}</span>}
          </p>
          <p className="cs-sheet-title">{selectedNode.title}</p>
          <p className="cs-sheet-shares">{shares}</p>
          {otherTags.length > 0 && (
            <div className="cs-sheet-tags">
              {otherTags.map(tag => <span key={tag}>{tag}</span>)}
            </div>
          )}
          <div className="cs-sheet-do">
            <button className="btn-quiet" onClick={handleOpenSelected}>{t('Open dream')}</button>
            <button className="cs-sheet-close" onClick={() => setSelectedNode(null)} aria-label={t('Close')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
