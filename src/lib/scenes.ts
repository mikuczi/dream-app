// A long dream has more than one scene, so it gets more than one picture (Miki, 31 Dec 2026): one for every three
// minutes of telling, at most three, because each counts towards the day's five. Every picture is made from its own
// part of the dream, in order; before, a picture only ever saw the first 1200 characters.

export const SCENE_SECONDS = 180
export const MOST_SCENES = 3
/** A part shorter than this doesn't carry a picture */
const LEAST = 60

/** More than three minutes: two pictures. More than six: three. */
export const pictureCount = (seconds?: number) => Math.min(Math.max(Math.ceil((seconds ?? 0) / SCENE_SECONDS), 1), MOST_SCENES)

/** The dream in up to `count` parts of about the same length, cut between sentences, or between words where nobody wrote a full stop. */
export function scenes(transcript: string, count: number): string[] {
  const text = transcript.replace(/\s+/g, ' ').trim()
  const n = Math.min(count, Math.max(Math.floor(text.length / LEAST), 1))
  if (n < 2) return [transcript]
  const parts: string[] = []
  let from = 0
  for (let i = 1; i < n; i++) {
    const ideal = Math.round((text.length * i) / n), reach = Math.round(text.length / n / 3)
    let cut = -1
    for (const m of text.matchAll(/[.!?…]["”»)]?\s/g)) {
      const at = m.index! + m[0].length
      if (at > from && Math.abs(at - ideal) <= reach && (cut < 0 || Math.abs(at - ideal) < Math.abs(cut - ideal))) cut = at
    }
    if (cut < 0) cut = text.indexOf(' ', ideal) + 1 || text.length
    parts.push(text.slice(from, cut).trim())
    from = cut
  }
  parts.push(text.slice(from).trim())
  return parts.filter(Boolean)
}
