import { useEffect, useState } from 'react'
import { onKeptChange, waitingRecording, type KeptRecording } from '../lib/keptRecording'

/** A dream that was recorded but never written down, kept on this device */
export function useWaitingRecording(owner: string): KeptRecording | null {
  const [waiting, setWaiting] = useState<KeptRecording | null>(null)
  useEffect(() => {
    let on = true
    const look = () => void waitingRecording(owner).then(r => { if (on) setWaiting(r) })
    look()
    const off = onKeptChange(look)
    return () => { on = false; off() }
  }, [owner])
  return waiting
}
