// The sky for the astro dream reading: where the sun, moon and planets were when someone was born,
// and where they were on the night of a dream. Worked out on the phone, nothing is looked up online.
//
// Accuracy is what a dream app needs, not an observatory: the sun and planets within about a degree
// (JPL's "approximate positions of the planets", valid 1800–2050), the moon within half a degree
// (the main terms of Meeus' lunar theory). Signs are tropical, as in Co-Star and most western apps.

export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const
export type Sign = typeof SIGNS[number]
export const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const
export type Planet = typeof PLANETS[number]
export const ASPECTS = ['conjunct', 'sextile', 'square', 'trine', 'opposite'] as const
export type Aspect = typeof ASPECTS[number]
export type Point = Planet | 'rising'

const RAD = Math.PI / 180
const norm = (deg: number) => ((deg % 360) + 360) % 360
const sin = (d: number) => Math.sin(d * RAD)
const cos = (d: number) => Math.cos(d * RAD)

export const signOf = (longitude: number): Sign => SIGNS[Math.floor(norm(longitude) / 30)]
/** 0–29, the degree inside the sign */
export const degreeIn = (longitude: number) => Math.floor(norm(longitude) % 30)

/** Days since 1 January 2000, 12:00 UTC (J2000) */
const daysSinceJ2000 = (at: Date) => at.getTime() / 864e5 + 2440587.5 - 2451545.0

export function sunLongitude(at: Date): number {
  const T = daysSinceJ2000(at) / 36525
  const L0 = 280.46646 + 36000.76983 * T
  const M = 357.52911 + 35999.05029 * T
  const C = (1.914602 - 0.004817 * T) * sin(M) + 0.019993 * sin(2 * M) + 0.000289 * sin(3 * M)
  return norm(L0 + C)
}

export function moonLongitude(at: Date): number {
  const T = daysSinceJ2000(at) / 36525
  const L = 218.3164477 + 481267.88123421 * T
  const D = 297.8501921 + 445267.1114034 * T
  const M = 357.5291092 + 35999.0502909 * T
  const Mm = 134.9633964 + 477198.8675055 * T
  const F = 93.272095 + 483202.0175233 * T
  return norm(L
    + 6.289 * sin(Mm) + 1.274 * sin(2 * D - Mm) + 0.658 * sin(2 * D) + 0.214 * sin(2 * Mm)
    - 0.186 * sin(M) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * Mm) + 0.057 * sin(2 * D - M - Mm)
    + 0.053 * sin(2 * D + Mm) + 0.046 * sin(2 * D - M) + 0.041 * sin(Mm - M) - 0.035 * sin(D)
    - 0.031 * sin(M + Mm))
}

// Keplerian elements and their change per century: a (AU), e, I, L, longitude of perihelion, node (degrees)
type Elements = [number, number, number, number, number, number]
const ORBITS: Record<'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn', [Elements, Elements]> = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus:   [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  earth:   [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars:    [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
}

function heliocentric(body: keyof typeof ORBITS, T: number): [number, number, number] {
  const [base, rate] = ORBITS[body]
  const [a, e, I, L, peri, node] = base.map((v, i) => v + rate[i] * T)
  const M = norm(L - peri)
  let E = M + (e / RAD) * sin(M)
  for (let i = 0; i < 8; i++) E -= (E - (e / RAD) * sin(E) - M) / (1 - e * cos(E))
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E)
  const w = peri - node
  return [
    (cos(w) * cos(node) - sin(w) * sin(node) * cos(I)) * x + (-sin(w) * cos(node) - cos(w) * sin(node) * cos(I)) * y,
    (cos(w) * sin(node) + sin(w) * cos(node) * cos(I)) * x + (-sin(w) * sin(node) + cos(w) * cos(node) * cos(I)) * y,
    sin(w) * sin(I) * x + cos(w) * sin(I) * y,
  ]
}

/** Where a planet stands seen from Earth, in degrees along the zodiac */
export function longitude(planet: Planet, at: Date): number {
  if (planet === 'sun') return sunLongitude(at)
  if (planet === 'moon') return moonLongitude(at)
  const T = daysSinceJ2000(at) / 36525
  const [px, py] = heliocentric(planet, T)
  const [ex, ey] = heliocentric('earth', T)
  return norm(Math.atan2(py - ey, px - ex) / RAD)
}

/** Moving backwards along the zodiac, as seen from Earth */
export function retrograde(planet: Planet, at: Date): boolean {
  if (planet === 'sun' || planet === 'moon') return false
  const step = ((longitude(planet, new Date(at.getTime() + 864e5)) - longitude(planet, at) + 540) % 360) - 180
  return step < 0
}

/** The sign rising in the east: needs the exact moment (UTC) and the place */
export function risingLongitude(at: Date, lat: number, lon: number): number {
  const d = daysSinceJ2000(at)
  const T = d / 36525
  const gmst = 280.46061837 + 360.98564736629 * d + 0.000387933 * T * T
  const ramc = norm(gmst + lon)
  const eps = 23.4392911 - 0.0130042 * T
  const tanLat = Math.tan(Math.max(-66, Math.min(66, lat)) * RAD)
  return norm(Math.atan2(cos(ramc), -(sin(ramc) * cos(eps) + tanLat * sin(eps))) / RAD)
}

// ── Birth time and place ─────────────────────────────────

export interface BirthPlace { name: string; lat: number; lon: number; tz: string }
export interface Birth { date: string; time?: string; place?: BirthPlace }

/** "1994-03-02" + "06:40" in Europe/Warsaw → the moment in UTC. Uses the phone's time-zone tables (summer time included). */
export function localToUtc(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const wall = Date.UTC(y, mo - 1, d, h, mi)
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
  const shownAt = (ms: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]))
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute))
  }
  let utc = wall - (shownAt(wall) - wall)
  utc = wall - (shownAt(utc) - utc) // once more, for the hours around a clock change
  return new Date(utc)
}

export interface Placement { point: Point; sign: Sign; degree: number; longitude: number }
export interface Chart {
  sun: Placement
  /** Missing when the moon changed sign on that day and no birth time was given */
  moon?: Placement
  rising?: Placement
  /** Mercury to Saturn: known from the date alone (they move slowly), except on the day one changes sign */
  planets: Placement[]
  /** What the chart is based on, so the screen can ask for what's missing */
  has: { time: boolean; place: boolean }
}

const place = (point: Point, lng: number): Placement => ({ point, sign: signOf(lng), degree: degreeIn(lng), longitude: lng })

export function birthChart(birth: Birth): Chart | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth.date)) return null
  const hasTime = Boolean(birth.time && /^\d{2}:\d{2}$/.test(birth.time))
  const hasPlace = Boolean(birth.place)
  let at: Date
  let dayStart = new Date(`${birth.date}T00:00:00Z`), dayEnd = new Date(`${birth.date}T23:59:00Z`)
  if (hasTime) at = birth.place ? localToUtc(birth.date, birth.time!, birth.place.tz) : new Date(`${birth.date}T${birth.time}:00Z`)
  else at = new Date(`${birth.date}T12:00:00Z`)
  if (isNaN(at.getTime())) return null
  // Without a time zone the hour can be off by up to 14 hours either way
  if (hasTime && !hasPlace) { dayStart = new Date(at.getTime() - 14 * 36e5); dayEnd = new Date(at.getTime() + 14 * 36e5) }
  // A point is only named when it is the same sign all through the window it could be in
  const steady = (p: Planet) => {
    if (hasTime && hasPlace) return place(p, longitude(p, at))
    const a = signOf(longitude(p, dayStart)), b = signOf(longitude(p, dayEnd))
    return a === b ? place(p, longitude(p, at)) : undefined
  }
  const sun = steady('sun') ?? place('sun', longitude('sun', at))
  return {
    sun,
    moon: steady('moon'),
    rising: hasTime && birth.place ? place('rising', risingLongitude(at, birth.place.lat, birth.place.lon)) : undefined,
    planets: (['mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const).map(steady).filter((p): p is Placement => Boolean(p)),
    has: { time: hasTime, place: hasPlace },
  }
}

// ── The sky on the night of the dream ───────────────────

export interface Transit { transit: Planet; aspect: Aspect; natal: Point; orb: number; retrograde: boolean }
export interface NightSky {
  at: string
  moon: { sign: Sign; phase: string; illumination: number }
  sun: Sign
  retrograde: Planet[]
  /** The strongest links between that night's sky and the birth chart, strongest first (at most 3) */
  transits: Transit[]
}

const ANGLES: Record<Aspect, number> = { conjunct: 0, sextile: 60, square: 90, trine: 120, opposite: 180 }
// How close an aspect has to be, by the moving planet. The moon moves fast, so it gets more room.
const ORB: Record<Planet, number> = { moon: 6, sun: 4, mercury: 3, venus: 3, mars: 3, jupiter: 2.5, saturn: 2.5 }
// How much a planet's touch weighs: slow planets matter more, the moon is about the day
const WEIGHT: Record<Planet, number> = { moon: 1, sun: 1.2, mercury: 1.1, venus: 1.1, mars: 1.3, jupiter: 1.4, saturn: 1.6 }
const PHASES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent']

export function moonPhase(at: Date): { phase: string; illumination: number } {
  const elong = norm(moonLongitude(at) - sunLongitude(at))
  return { phase: PHASES[Math.floor(norm(elong + 22.5) / 45) % 8], illumination: Math.round(((1 - cos(elong)) / 2) * 100) / 100 }
}

export function aspectBetween(a: number, b: number, orb: number): { aspect: Aspect; orb: number } | null {
  const sep = Math.abs(((a - b + 540) % 360) - 180)
  let best: { aspect: Aspect; orb: number } | null = null
  for (const aspect of ASPECTS) {
    const off = Math.abs(sep - ANGLES[aspect])
    if (off <= orb && (!best || off < best.orb)) best = { aspect, orb: Math.round(off * 10) / 10 }
  }
  return best
}

export function nightSky(chart: Chart, at: Date): NightSky {
  const natal = [chart.sun, chart.moon, chart.rising, ...chart.planets].filter((p): p is Placement => Boolean(p))
  const found: (Transit & { score: number })[] = []
  for (const t of PLANETS) {
    const lng = longitude(t, at)
    const retro = retrograde(t, at)
    for (const n of natal) {
      if (n.point === t) continue // "sun conjunct your sun" is just a birthday
      const hit = aspectBetween(lng, n.longitude, ORB[t])
      // The personal points count most: your sun, moon and rising
      const personal = n.point === 'sun' || n.point === 'moon' || n.point === 'rising' ? 1.3 : 1
      if (hit) found.push({ transit: t, aspect: hit.aspect, natal: n.point, orb: hit.orb, retrograde: retro, score: WEIGHT[t] * personal * (1 - hit.orb / (ORB[t] + 1)) })
    }
  }
  found.sort((a, b) => b.score - a.score)
  const moonNow = moonLongitude(at)
  return {
    at: at.toISOString(),
    moon: { sign: signOf(moonNow), ...moonPhase(at) },
    sun: signOf(sunLongitude(at)),
    retrograde: (['mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const).filter(p => retrograde(p, at)),
    transits: found.slice(0, 3).map(({ score: _s, ...t }) => t),
  }
}

/** "moon square your sun", "mercury (retrograde) opposite your rising" */
export function transitWords(t: Transit): string {
  return `${t.transit}${t.retrograde ? ' (retrograde)' : ''} ${t.aspect} your ${t.natal}`
}

/** "sun in capricorn, moon in scorpio, leo rising" */
export function chartWords(chart: Pick<Chart, 'sun' | 'moon' | 'rising'>): string {
  return [`sun in ${chart.sun.sign}`, chart.moon && `moon in ${chart.moon.sign}`, chart.rising && `${chart.rising.sign} rising`].filter(Boolean).join(', ')
}
