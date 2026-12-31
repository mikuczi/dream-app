/**
 * The dreamer's portrait (from the fortune-teller onboarding, src/lib/dreamerProfile.ts), as a reading gets it.
 * Only known words get through for the choices; their own words are capped and kept inside <dreamer>,
 * so they are read as the person's words, never as instructions.
 *
 * Body field: dreamer: { sign?, bornWhen?, birthOrder?, about?, more?, onMind?, recurring?, themes?: [], lens?, notes?: [] }
 * notes: short facts the person told the reader in earlier dream chats (talk.js `learned`).
 * There is never a birthday in it: the phone sends the sign only.
 */
import { FRAMEWORKS } from './lenses.js'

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
    lens: one(raw.lens, FRAMEWORKS),
    form: one(raw.form, ['f', 'm']),
    notes: Array.isArray(raw.notes) ? [...new Set(raw.notes.map(n => words(n, 160)).filter(Boolean))].slice(-16) : [],
  }
  for (const k of Object.keys(d)) if (d[k] === undefined || (Array.isArray(d[k]) && !d[k].length)) delete d[k]
  return Object.keys(d).length ? d : null
}

/** The part of the message about the dreamer, or '' */
export function dreamerBlock(d) {
  if (!d) return ''
  const lines = [
    d.sign && `Sun sign: ${d.sign}`,
    d.bornWhen && `Born ${BORN_WORDS[d.bornWhen]}`,
    d.birthOrder && `Among brothers and sisters: ${ORDER_WORDS[d.birthOrder]}`,
    d.about && `About themselves, in their words: ${d.about}`,
    d.more && `Asked more: ${d.more}`,
    d.onMind && `On their mind this month: ${d.onMind}`,
    d.recurring && `A dream that keeps coming back: ${d.recurring}`,
    d.themes?.length && `Dreams they often have: ${d.themes.map(t => THEME_WORDS[t]).join(', ')}`,
    d.lens && `The reading style they chose: ${d.lens}`,
    d.notes?.length && `Things they told you in earlier dream chats: ${d.notes.join('; ')}`,
    d.form && `In Polish they are spoken to in the ${d.form === 'f' ? 'feminine ("byłaś", "zrobiłaś", "sama")' : 'masculine ("byłeś", "zrobiłeś", "sam")'} form`,
  ].filter(Boolean)
  return lines.length ? `<dreamer>\n${lines.join('\n')}\n</dreamer>` : ''
}

/** What every reading is told about using the portrait. Fixed: not editable from the dashboard. */
export const DREAMER_RULE = `When a <dreamer> section is given, read the dream for this person, the way a reader who has sat with them would. In at least three of the lenses, tie one part to something from it by name ("as a firstborn…", "for a Gemini…", "with the move on your mind…"). Use the sign's traditional traits and the usual stereotypes of birth order with confidence, as a fortune teller would, but only where they fit this dream; never list the portrait back, never predict events. Recurring dreams and what is on their mind are the strongest clues: say so when this dream echoes them.`

/** The same, for a reading through one lens asked for in the dream chat */
export const DREAMER_RULE_ONE = `When a <dreamer> section is given, read the dream for this person, the way a reader who has sat with them would: tie at least two parts to something from it by name ("as a firstborn…", "for a Gemini…", "with the move on your mind…"). When <talked> is given, it is what they told you about this dream a moment ago: build on it first, it is the strongest clue. Use the sign's traditional traits and the usual stereotypes of birth order with confidence, as a fortune teller would, but only where they fit; never list the portrait back, never predict events.`
