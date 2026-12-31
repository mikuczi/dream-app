// The second reading of a dream: the dream against the dreamer's own sky (Co-Star style).
// The chart and that night's sky are worked out here (lib/sky.ts). Only signs, planets and aspects
// go to our server with the dream, never the birthday, birth time or birth place.
import { askFirst, idToken, ReadingError, readingMessage } from './analyze'
import { birthChart, chartWords, nightSky, transitWords, type Birth, type Chart, type NightSky } from './sky'
import type { AstroDreamReading, Dream } from '../types/dream'

export interface SkyPayload {
  chart: { sun: string; moon?: string; rising?: string }
  sky: { moon: { sign: string; phase: string }; sun: string; retrograde: string[]; transits: NightSky['transits'] }
}

/** The night of the dream: when it was told (most people record in the morning, right after) */
export const skyMoment = (dream: Pick<Dream, 'createdAt'>) => new Date(dream.createdAt)

export function skyFor(birth: Birth, dream: Pick<Dream, 'createdAt'>): { chart: Chart; sky: NightSky; payload: SkyPayload } | null {
  const chart = birthChart(birth)
  if (!chart) return null
  const sky = nightSky(chart, skyMoment(dream))
  return {
    chart, sky,
    payload: {
      chart: { sun: chart.sun.sign, moon: chart.moon?.sign, rising: chart.rising?.sign },
      sky: { moon: { sign: sky.moon.sign, phase: sky.moon.phase }, sun: sky.sun, retrograde: sky.retrograde, transits: sky.transits },
    },
  }
}

/** What the "why" can point at, in the same words the server checks against */
export const skyItems = (sky: NightSky) => [...sky.transits.map(transitWords), `moon in ${sky.moon.sign}`, sky.moon.phase, ...sky.retrograde.map(p => `${p} retrograde`)]

export async function requestAstroReading(dream: Dream, birth: Birth): Promise<AstroDreamReading> {
  const backend = import.meta.env.VITE_BACKEND_URL
  if (!backend) throw new ReadingError('not_connected', readingMessage('not_connected'))
  const made = skyFor(birth, dream)
  if (!made) throw new ReadingError('no_chart', readingMessage('no_chart'))
  await askFirst()
  const token = await idToken()
  let res: Response
  try {
    res = await fetch(`${backend}/astro-reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        transcript: dream.transcript, dreamDate: dream.createdAt.slice(0, 10), mood: dream.mood, tags: dream.tags,
        ...made.payload,
      }),
    })
  } catch {
    throw new ReadingError('offline', readingMessage('offline'))
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok || typeof body.headline !== 'string') {
    const code = typeof body.error === 'string' ? body.error : 'server_error'
    throw new ReadingError(code, readingMessage(code))
  }
  return {
    headline: body.headline, lines: body.lines ?? [], why: body.why ?? [], do: body.do ?? [], dont: body.dont ?? [],
    chart: chartWords(made.chart), skyAt: made.sky.at, createdAt: new Date().toISOString(),
  }
}
