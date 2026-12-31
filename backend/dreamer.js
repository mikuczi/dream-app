/**
 * The dreamer's portrait (from the fortune-teller onboarding, src/lib/dreamerProfile.ts), as a reading gets it.
 * Only known words get through for the choices; their own words are capped and kept inside <dreamer>,
 * so they are read as the person's words, never as instructions.
 *
 * Body field: dreamer: { sign?, bornWhen?, birthOrder?, about?, more?, onMind?, recurring?, themes?: [], lens?, notes?: [], wrong?: [], vague?: [] }
 * notes: short facts the person told the reader in earlier dream chats (talk.js `learned`), or said yes to under a reading.
 * wrong: what a reading claimed about them and they said no to (claims.js), so it is never said again.
 * vague: what they said was true of anybody.
 * There is never a birthday in it: the phone sends the sign only.
 */
import { ALL_SCHOOLS } from './lenses.js'

export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const BORN = ['morning', 'afternoon', 'evening', 'night']
const ORDERS = ['only', 'eldest', 'middle', 'youngest']
const THEMES = ['chased', 'falling', 'flying', 'late', 'teeth', 'water', 'lost', 'dead']

const ORDER_WORDS = { only: 'an only child', eldest: 'the firstborn', middle: 'a middle child', youngest: 'the youngest' }
const BORN_WORDS = { morning: 'in the morning (a day chart)', afternoon: 'in the afternoon (a day chart)', evening: 'in the evening (a night chart)', night: 'at night (a night chart)' }
const THEME_WORDS = { chased: 'being chased', falling: 'falling', flying: 'flying', late: 'being late or unprepared', teeth: 'teeth falling out', water: 'water', lost: 'being lost', dead: 'someone who died' }

const one = (v, allowed) => (typeof v === 'string' && allowed.includes(v.toLowerCase()) ? v.toLowerCase() : undefined)
const words = (v, max) => {
  if (typeof v !== 'string') return undefined
  const s = v.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()
  return s ? s.slice(0, max) : undefined
}

/** A clean copy, or null when there is nothing in it */
export function cleanDreamer(raw) {
  if (!raw || typeof raw !== 'object') return null
  const d = {
    sign: one(raw.sign, SIGNS),
    bornWhen: one(raw.bornWhen, BORN),
    birthOrder: one(raw.birthOrder, ORDERS),
    about: words(raw.about, 600),
    more: words(raw.more, 400),
    onMind: words(raw.onMind, 300),
    recurring: words(raw.recurring, 400),
    themes: Array.isArray(raw.themes) ? [...new Set(raw.themes.map(t => one(t, THEMES)).filter(Boolean))] : [],
    lens: one(raw.lens, ALL_SCHOOLS),
    form: one(raw.form, ['f', 'm']),
    notes: Array.isArray(raw.notes) ? [...new Set(raw.notes.map(n => words(n, 160)).filter(Boolean))].slice(-16) : [],
    wrong: Array.isArray(raw.wrong) ? [...new Set(raw.wrong.map(n => words(n, 160)).filter(Boolean))].slice(-10) : [],
    vague: Array.isArray(raw.vague) ? [...new Set(raw.vague.map(n => words(n, 160)).filter(Boolean))].slice(-6) : [],
  }
  for (const k of Object.keys(d)) if (d[k] === undefined || (Array.isArray(d[k]) && !d[k].length)) delete d[k]
  return Object.keys(d).length ? d : null
}

/** Did they tell us anything about their life? A sign, a birth order or a favourite school isn't that. */
export const knowsLife = ({ dreamer: d, said } = {}) => Boolean(said?.length || d?.about || d?.more || d?.onMind || d?.recurring || d?.notes?.length)

/** The part of the message about the dreamer, or '' */
export function dreamerBlock(d) {
  if (!d) return ''
  const lines = [
    d.sign && `Sun sign: ${d.sign}`,
    d.bornWhen && `Born ${BORN_WORDS[d.bornWhen]}`,
    d.birthOrder && `Among brothers and sisters: ${ORDER_WORDS[d.birthOrder]}`,
    d.about && `About themselves, in their words: ${d.about}`,
    d.more && `Asked more: ${d.more}`,
    d.onMind && `On their mind when they first told you about themselves (it may have passed): ${d.onMind}`,
    d.recurring && `A dream that keeps coming back: ${d.recurring}`,
    d.themes?.length && `Dreams they often have: ${d.themes.map(t => THEME_WORDS[t]).join(', ')}`,
    d.lens && `The reading style they chose: ${d.lens}`,
    d.notes?.length && `Things they told you in earlier dream chats: ${d.notes.join('; ')}`,
    d.form && `In Polish they are spoken to in the ${d.form === 'f' ? 'feminine ("byłaś", "zrobiłaś", "sama")' : 'masculine ("byłeś", "zrobiłeś", "sam")'} form`,
    d.wrong?.length && `You said these before and they answered "not true". Never say them again, in any words: ${d.wrong.join('; ')}`,
    d.vague?.length && `You said these before and they answered "that's anybody". Too general, so be more exact about this person: ${d.vague.join('; ')}`,
  ].filter(Boolean)
  return lines.length ? `<dreamer>\n${lines.join('\n')}\n</dreamer>` : ''
}

/** What every reading is told about using the portrait. Fixed: not editable from the dashboard. */
export const DREAMER_RULE = `When a <dreamer> section is given, read the dream for this person, the way a reader who has sat with them would. In at least three of the lenses, tie one part to something from it by name ("as a firstborn…", "for a Gemini…", "with the move on your mind…"). Use the sign's traditional traits and the usual stereotypes of birth order with confidence, as a fortune teller would, but only where they fit this dream; never list the portrait back, never predict events. Recurring dreams and what is on their mind are the strongest clues: say so when this dream echoes them.`

/**
 * The same, for a reading through one school asked for in the dream chat. Here the clues are ranked by what they really
 * say about somebody: their own words first. Sign and birth order hardly touch personality (docs/dream-research/a-depth.md
 * 3.7), so only the schools that work with them may, and their SKILL.md says how.
 */
export const DREAMER_RULE_ONE = `When a <dreamer> section is given, read the dream for this person, the way a reader who has sat with them would. The clues, strongest first: what they told you about this dream a moment ago (<talked>, when given), what is on their mind, what they told you in earlier chats and about themselves, a dream that keeps coming back. Tie at least two parts to one of these by name ("with the move on your mind…"). Their sign and their place among brothers and sisters say little about a person: use them only where this school itself works with them, and never as a reason. When nothing you know fits, say less and mark it as a guess instead of filling the gap. Never list the portrait back, never predict events.`
