/**
 * What a reading takes to be true about the dreamer, as short sentences they can answer: that's me, not me, that's anybody.
 *
 * A reading always sounds right when it is vague, so "it felt accurate" proves nothing (the Barnum effect).
 * These sentences can be wrong, or true of everybody. The dreamer taps which, and that does three things:
 *   - the app can say honestly how often the reader is right about this person, and through which school
 *   - what was right goes into the portrait, what was wrong is never said again (dreamer.js)
 *   - the schools that land for this person are offered first (src/lib/schools.ts)
 */
export const CLAIM_FROM = ['told', 'dream', 'guess']

/** A new ending doesn't interpret, and the point of three other people is that nobody tells the dreamer what is so */
export const NO_CLAIMS = ['nightmare', 'group']

export const CLAIMS_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: { text: { type: 'string' }, from: { type: 'string', enum: CLAIM_FROM } },
    required: ['text', 'from'],
    additionalProperties: false,
  },
}

export const CLAIMS_RULE = `claims: 2 or 3 things your reading takes to be true about the dreamer's waking life. They will tap "that's me", "not me" or "that's anybody" on each, so each one has to be able to be wrong, and has to be about them.
  - text: one plain sentence to "you", under 16 words, about their life now: a person, a decision, something put off, something carried. Never about the dream itself, and never a question.
  - Be specific. If half of all people would say yes ("you sometimes doubt yourself"), it is worth nothing: sharpen it until most people would say no.
  - No flattery, no "but also" that covers both sides, nothing about health, sex, religion, politics or money unless they brought it up.
  - from: "told" only when they said it themselves, so that it can't be a surprise to them. "dream" when a detail of the dream points at it. "guess" for everything else, also for how they feel about something they told you. At least one is a "guess" or "dream": repeating what they told you is not a reading.
  - Say the same things in the reading: a claim that is not in the reading, or a reading that hides its bets, has failed.
  - When all you have is the dream, and nothing about their life, give only one, as a "guess": you don't know them yet.
  - An empty list when support_note is not empty.`

/**
 * At most three short, different sentences; anything else is left out rather than failing the reading.
 * `known`: they told us something about their life. If not, one guess is the most: nobody can read a life from a dream alone.
 */
export function cleanClaims(raw, supportNote = '', known = true) {
  if (supportNote || !Array.isArray(raw)) return []
  const seen = new Set()
  const claims = raw.flatMap(c => {
    const text = typeof c?.text === 'string' ? c.text.replace(/\s+/g, ' ').trim().slice(0, 160) : ''
    const key = text.toLowerCase()
    if (text.length < 8 || text.endsWith('?') || seen.has(key)) return []
    seen.add(key)
    return [{ text, from: CLAIM_FROM.includes(c.from) ? c.from : 'guess' }]
  })
  return known ? claims.slice(0, 3) : claims.slice(0, 1).map(c => ({ ...c, from: c.from === 'told' ? 'guess' : c.from }))
}
