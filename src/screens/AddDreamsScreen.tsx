import { useEffect, useRef, useState } from 'react'
import './AddDreamsScreen.css'
import { dayKey, splitDreams, type DreamPiece } from '../lib/splitDreams'
import { plural, t } from '../lib/i18n'

interface Entry { id: number; text: string; date: string }

interface Props {
  onSave: (dreams: { text: string; date: string }[]) => void
  onBack: () => void
}

const MOST = 50
let next = 1

/** Keeps the box somebody is writing in between the top and the Save button, also when the keyboard takes half the screen */
function showCurrentBox() {
  const li = document.activeElement?.closest<HTMLElement>('.add-dreams li')
  const page = li?.closest<HTMLElement>('.add-dreams')
  // A box taller than the space left scrolls with the words by itself
  if (li && page && li.offsetHeight < page.clientHeight - parseFloat(getComputedStyle(page).scrollPaddingBottom || '0')) li.scrollIntoView({ block: 'nearest' })
}

/** Several dreams at once: one box each, or a page of old notes that is split up by itself. */
export function AddDreamsScreen({ onSave, onBack }: Props) {
  const today = dayKey(new Date())
  const blank = (p?: DreamPiece): Entry => ({ id: next++, text: p?.text ?? '', date: p?.date ?? today })
  const [entries, setEntries] = useState<Entry[]>(() => [blank()])
  const [note, setNote] = useState('')
  const [leaving, setLeaving] = useState(false)
  const boxes = useRef(new Map<number, HTMLTextAreaElement>())
  const focus = useRef<number | null>(null)

  const ready = entries.filter(e => e.text.trim())
  const change = (id: number, part: Partial<Entry>) => setEntries(all => all.map(e => (e.id === id ? { ...e, ...part } : e)))

  // Boxes grow with what is in them
  useEffect(() => {
    boxes.current.forEach(box => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight}px` })
    if (focus.current !== null) { boxes.current.get(focus.current)?.focus(); focus.current = null }
    showCurrentBox()
  }, [entries])

  useEffect(() => {
    window.addEventListener('resize', showCurrentBox) // the keyboard opening or closing
    return () => window.removeEventListener('resize', showCurrentBox)
  }, [])

  function addBox() {
    const e = blank()
    // The one before is the likeliest night when somebody writes down old dreams
    e.date = entries[entries.length - 1]?.date ?? today
    focus.current = e.id
    setEntries([...entries, e])
  }

  function paste(e: React.ClipboardEvent, entry: Entry) {
    const pieces = splitDreams(e.clipboardData.getData('text')).slice(0, MOST)
    if (entry.text.trim() || (pieces.length < 2 && !pieces[0]?.date)) return // an ordinary paste
    e.preventDefault()
    setEntries(all => all.flatMap(x => (x.id === entry.id ? pieces.map(blank) : [x])).slice(0, MOST))
    setNote(pieces.length > 1 ? plural(pieces.length, 'We found {n} dream. Check the nights, then save.', 'We found {n} dreams. Check the nights, then save.') : '')
  }

  return (
    <div className="add-dreams" onFocus={showCurrentBox}>
      <button className="add-dreams-back glass glass-circle" onClick={() => (ready.length ? setLeaving(true) : onBack())} aria-label={t('Close')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <h1>{t('Several dreams')}</h1>
      <p className="add-dreams-sub">{t('One box for each. Or paste a page of old notes and it’s split up for you.')}</p>
      {note && <p className="add-dreams-note" role="status">{note}</p>}

      <ol>
        {entries.map((e, i) => (
          <li key={e.id}>
            <div className="add-dreams-top">
              <label>
                <span>{t('Night before')}</span>
                <input type="date" value={e.date} max={today} aria-label={t('Dream {n}, date', { n: i + 1 })} onChange={x => change(e.id, { date: x.target.value && x.target.value <= today ? x.target.value : today })} />
              </label>
              {entries.length > 1 && <button onClick={() => setEntries(entries.filter(x => x.id !== e.id))} aria-label={t('Remove dream {n}', { n: i + 1 })}>{t('Remove')}</button>}
            </div>
            <textarea
              ref={box => { if (box) boxes.current.set(e.id, box); else boxes.current.delete(e.id) }}
              value={e.text} rows={3} maxLength={20000} placeholder={t('What do you remember?')} aria-label={t('Dream {n}', { n: i + 1 })}
              onChange={x => change(e.id, { text: x.target.value })} onPaste={x => paste(x, e)} />
          </li>
        ))}
      </ol>
      {entries.length < MOST && <button className="btn-quiet" onClick={addBox}>{t('Another dream')}</button>}

      <div className="add-dreams-foot">
        <button className="btn-primary" disabled={!ready.length} onClick={() => onSave(ready.map(e => ({ text: e.text.trim(), date: e.date })))}>
          {ready.length > 1 ? plural(ready.length, 'Save {n} dream', 'Save {n} dreams') : t('Save dream')}
        </button>
      </div>

      {leaving && (
        <div className="sheet-scrim add-dreams-scrim" onClick={() => setLeaving(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="add-leave" onClick={e => e.stopPropagation()}>
            <p className="sheet-title" id="add-leave">{t('Leave without saving?')}</p>
            <p className="sheet-sub">{t('What you wrote here will be gone.')}</p>
            <button className="btn-primary" onClick={() => setLeaving(false)}>{t('Keep writing')}</button>
            <button className="btn-quiet is-danger" onClick={onBack}>{t('Throw away')}</button>
          </div>
        </div>
      )}
    </div>
  )
}
