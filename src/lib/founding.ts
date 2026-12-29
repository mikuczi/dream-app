// The 100 founding places, counted by the server from real payments (api/founding.js).
import { useEffect, useState } from 'react'
import { SITE } from './site'
import { FOUNDING_PLACES } from './plan'

export interface Founding { total: number; taken: number; left: number; counting: boolean }

export async function fetchFounding(): Promise<Founding | null> {
  try {
    const res = await fetch(`${SITE}/api/founding`)
    if (!res.ok) return null
    const f = await res.json() as Founding
    return typeof f.left === 'number' && f.total === FOUNDING_PLACES ? f : null
  } catch {
    return null
  }
}

/** null while loading or when the count can't be had: then the places are announced without a number. */
export function useFounding(): Founding | null {
  const [f, setF] = useState<Founding | null>(null)
  useEffect(() => {
    let live = true
    void fetchFounding().then(r => { if (live) setF(r) })
    return () => { live = false }
  }, [])
  return f
}
