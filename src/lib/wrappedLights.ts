// The lights of Dreams wrapped. A fixed set of lit shapes that never leave the screen: from card to
// card they travel, split, lie down and gather, so each card is made out of the one before it.
// The maths only; drawing is in components/WrappedLights.tsx.

export const LIGHTS = 14

/** How fast a light arrives. Settled after about 1.5 s, without swinging past (critically damped). */
const PULL = 4
/** Sides that shrink go first and sides that grow follow: a door is a thin line before it gets long,
 *  so many of them changing at once stay lines and never become a pile of boxes */
const SHRINK = 7
const GROW = 3.4
/** Each light sets off a little after the one before it */
const APART_MS = 38
const PICTURE_S = 1.1

/** Where a light goes. Read from the layout of a card. */
export interface Spot {
  x: number; y: number; w: number; h: number
  /** 0 to 1 */
  glow: number
  /** How strong its reflection in the water below is */
  water: number
  /** Room for that reflection, in px. 0: as deep as under the logo */
  deep: number
  round: number
  picture?: string
}

const MOVES = ['x', 'y', 'w', 'h', 'glow', 'water', 'deep', 'round'] as const
type Move = typeof MOVES[number]

export interface Light extends Record<Move, number> {
  speed: Record<Move, number>
  to: Spot
  /** ms until it follows its new spot */
  next: { spot: Spot; wait: number } | null
  /** Pictures in the door and how visible each is */
  pictures: Map<string, number>
  /** Seconds since it got its spot, for the slow push into a picture */
  age: number
}

const still = () => Object.fromEntries(MOVES.map(m => [m, 0])) as Record<Move, number>

/** Lights beyond the number of spots share one: they hide behind the light that is already there. */
export function spotFor(spots: Spot[], i: number): Spot {
  const spot = spots[i % spots.length]
  return i < spots.length || (spot.glow === 1 && !spot.picture) ? (i < spots.length ? spot : { ...spot, water: 0 }) : { ...spot, glow: 0, water: 0, picture: undefined }
}

/** The first moment: a thin line of light, about to open */
export function lightsAt(spots: Spot[]): Light[] {
  return Array.from({ length: LIGHTS }, (_, i) => {
    const to = spotFor(spots, i)
    return { ...to, x: to.x + to.w / 2 - 1, w: 2, glow: 0, water: 0, speed: still(), to, next: null, pictures: new Map(), age: 0 }
  })
}

/** Sends the lights to the spots of the next card. Works at any moment, also halfway through a move. */
export function aim(lights: Light[], spots: Spot[], now: boolean): void {
  if (!spots.length) return
  lights.forEach((l, i) => {
    const spot = spotFor(spots, i)
    if (!now) { l.next = { spot, wait: Math.min(i, spots.length) * APART_MS }; return }
    Object.assign(l, { ...spot, picture: undefined, speed: still(), to: spot, next: null, age: 0 })
    l.pictures = new Map(spot.picture ? [[spot.picture, 1]] : [])
  })
}

/** Moves everything on by `s` seconds. `ready` says whether a picture has loaded. */
export function step(lights: Light[], s: number, ready: (url: string) => boolean): void {
  for (const l of lights) {
    if (l.next && (l.next.wait -= s * 1000) <= 0) { l.to = l.next.spot; l.next = null; l.age = 0 }
    l.age += s
    for (const m of MOVES) {
      const gap = l[m] - l.to[m]
      const pull = m === 'w' || m === 'h' ? (gap > 0 ? SHRINK : GROW) : PULL
      const e = Math.exp(-pull * s), push = (l.speed[m] + pull * gap) * s
      l[m] = l.to[m] + (gap + push) * e
      l.speed[m] = (l.speed[m] - pull * push) * e
    }
    if (l.to.picture && ready(l.to.picture) && !l.pictures.has(l.to.picture)) l.pictures.set(l.to.picture, 0)
    for (const [url, seen] of l.pictures) {
      const next = seen + (url === l.to.picture ? s : -s) / PICTURE_S
      if (next <= 0 && url !== l.to.picture) l.pictures.delete(url)
      else l.pictures.set(url, Math.max(0, Math.min(1, next)))
    }
  }
}
