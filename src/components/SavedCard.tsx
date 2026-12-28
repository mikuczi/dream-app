import { useEffect, useState } from 'react'
import './SavedCard.css'
import { DoorMark } from './DoorMark'
import type { Dream } from '../types/dream'

interface Props {
  dream: Dream
  onOpen: () => void
  onAddMore: () => void
  /** Most mornings there was more than one */
  onAnother: () => void
  onClose: () => void
}

/** The dream is in the journal. The card leaves by itself; adding more is only an offer. */
export function SavedCard({ dream, onOpen, onAddMore, onAnother, onClose }: Props) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (held) return
    const t = setTimeout(onClose, 9000)
    return () => clearTimeout(t)
  }, [held, onClose])

  return (
    <div className="saved-card" role="status" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <button className="saved-card-dream" onClick={onOpen}>
        <DoorMark size={34} />
        <span>
          <b>{dream.title}</b>
          <small>Saved. Only you can see it.</small>
        </span>
      </button>
      <div className="saved-card-next">
        <button className="saved-card-more" onClick={onAnother}>Another dream</button>
        <button className="saved-card-more" onClick={onAddMore}>Add details</button>
      </div>
    </div>
  )
}
