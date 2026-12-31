// The dreamer's portrait: what the fortune-teller onboarding learns about a person, and how it is read back.
//
// Each question comes from a school of dream reading and what it needs to know about the dreamer
// (docs/dream-schools.md):
//   about      Artemidorus (Oneirocritica): the same dream means different things for different people, so ask who they are
//   bornWhen   astrology: a day chart or a night chart ("sect")
//   birthOrder Adler: birth order shapes a person's style of life, and dreams rehearse it
//   onMind     continuity hypothesis (Hall, Domhoff, Schredl) and Freud's day residue: waking concerns go into dreams
//   recurring  Jung (a dream returns until it is heard) and threat simulation (Revonsuo): dreams that repeat
//   themes     typical dreams (Nielsen's Typical Dreams Questionnaire): chased, falling, flying, late, teeth…
//   lens       the five meaning styles already in the app (jungian, freudian, symbolic, neuroscience, narrative)
// The rest is learned one question at a time in the dream chat (notes), and from the yes and no under a reading
// (notes, wrong, fits). See lib/schools.ts for what a school does with it.
//
// Everything stays private, in the person's own settings. A reading gets a short, cleaned version (forReading).
import type { PolishForm } from './polishForm.ts'
import type { ClaimAnswer, DreamInterpretation, ZodiacSign } from '../types/dream'
import { t as tr, uiLang } from './i18n.ts'

export type BornWhen = 'morning' | 'afternoon' | 'evening' | 'night' | 'unknown'
export type BirthOrder = 'only' | 'eldest' | 'middle' | 'youngest'
export type DreamTheme = 'chased' | 'falling' | 'flying' | 'late' | 'teeth' | 'water' | 'lost' | 'dead'
export type Lens = DreamInterpretation['framework']
/** The five the portrait asks about */
export type PortraitLens = 'jungian' | 'freudian' | 'symbolic' | 'neuroscience' | 'narrative'

/** Answers to what a school said about them. anybody: true, but true of everybody. */
export interface Fit { yes: number; no: number; anybody?: number }
/** Everything answered. "Anybody" doesn't count as right: a reading that fits all fits nobody. */
export const answersOf = (f?: Fit) => (f ? f.yes + f.no + (f.anybody ?? 0) : 0)

export interface DreamerProfile {
  /** "Tell me about yourself", in their own words */
  about?: string
  /** The oracle's own follow-up question and the answer to it */
  more?: { q: string; a: string }
  bornWhen?: BornWhen
  /** The clock time of birth when they said one, "23:40" */
  bornAt?: string
  /** Where they were born, as they said it ("Gdańsk", in Polish "Gdańsku") */
  bornPlace?: string
  birthOrder?: BirthOrder
  onMind?: string
  recurring?: string
  themes?: DreamTheme[]
  /** The meaning style that sounded most like them */
  lens?: PortraitLens
  /** What they told the reader in dream chats, or said yes to under a reading, as short facts ("Has a younger brother abroad"), oldest first */
  notes?: string[]
  /** How Polish speaks to them, when they chose it in Settings: "zrobiłaś" or "zrobiłeś" */
  form?: PolishForm
  /** What a reading claimed about them and they said no to, oldest first. Never said again. */
  wrong?: string[]
  /** What a reading said that they found true of anybody, oldest first: the reader has to be more exact */
  vague?: string[]
  /** How often each school was right about them: their answers under its readings */
  fits?: Partial<Record<Lens, Fit>>
  updatedAt?: number
}

/** The most facts kept from dream chats; the oldest go first */
export const MAX_NOTES = 40

/** Adds what the reader learned in a dream chat, without repeats. Returns the same profile when nothing is new. */
export function addNotes(p: DreamerProfile | undefined, learned: string[]): DreamerProfile {
  const have = p?.notes ?? []
  const seen = new Set(have.map(n => n.toLowerCase()))
  const fresh = learned.map(l => l.trim()).filter(l => l.length > 3 && !seen.has(l.toLowerCase()) && (seen.add(l.toLowerCase()), true))
  if (!fresh.length) return p ?? {}
  return { ...p, notes: [...have, ...fresh.map(l => clip(l, 160))].slice(-MAX_NOTES) }
}

export const MAX_WRONG = 20

/**
 * Their answer to one claim under a reading. A yes becomes a fact in the portrait; a no, or "that's anybody", is
 * remembered, so it is never said again. Answering again takes the old answer back first.
 */
export function answerClaim(p: DreamerProfile | undefined, school: Lens, text: string, answer: ClaimAnswer, before?: ClaimAnswer): DreamerProfile {
  const clean = clip(text, 160)
  const same = (x: string) => x.toLowerCase() === clean.toLowerCase()
  const was = p?.fits?.[school]
  const count = (a: ClaimAnswer) => Math.max(0, (was?.[a] ?? 0) + Number(answer === a) - Number(before === a))
  const [notes, wrong, vague] = [p?.notes, p?.wrong, p?.vague].map(list => (list ?? []).filter(n => !same(n)))
  ;({ yes: notes, no: wrong, anybody: vague })[answer].push(clean)
  // Settings are saved by merging, so a list that got empty is kept as an empty list: a missing one would come back
  return { ...p, notes: notes.slice(-MAX_NOTES), wrong: wrong.slice(-MAX_WRONG), vague: vague.slice(-MAX_WRONG), fits: { ...p?.fits, [school]: { yes: count('yes'), no: count('no'), anybody: count('anybody') } } }
}

/** How often the reader was right about them, over every school */
export function rightSoFar(p?: DreamerProfile): { yes: number; of: number } {
  const all = Object.values(p?.fits ?? {})
  return { yes: all.reduce((n, f) => n + f.yes, 0), of: all.reduce((n, f) => n + answersOf(f), 0) }
}

/** The five offered in the portrait. Every school a dream can be read through is in data/schoolSkills. */
export const LENSES: PortraitLens[] = ['jungian', 'freudian', 'symbolic', 'neuroscience', 'narrative']
const BORN: BornWhen[] = ['morning', 'afternoon', 'evening', 'night', 'unknown']
const ORDERS: BirthOrder[] = ['only', 'eldest', 'middle', 'youngest']
export const THEMES: DreamTheme[] = ['chased', 'falling', 'flying', 'late', 'teeth', 'water', 'lost', 'dead']

// ── What a fortune teller would say ─────────────────────────

const SIGNS: ZodiacSign[] = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const SIGN_STARTS: [number, number][] = [[3, 21], [4, 20], [5, 21], [6, 21], [7, 23], [8, 23], [9, 23], [10, 23], [11, 22], [12, 22], [1, 20], [2, 19]]
export const SIGN_GLYPH: Record<ZodiacSign, string> = {
  aries: '♈', taurus: '♉', gemini: '♊', cancer: '♋', leo: '♌', virgo: '♍',
  libra: '♎', scorpio: '♏', sagittarius: '♐', capricorn: '♑', aquarius: '♒', pisces: '♓',
}

/** The traits tradition gives each sign, and where they show up at night */
export const SIGN_READS: Record<ZodiacSign, { trait: string; dreams: string; said: string }> = {
  aries:       { trait: 'first in, impatient, brave', dreams: 'races, fights, doors you kick open', said: 'Aries. You go first and ask later, so your dreams will hand you races, fights and doors to kick open.' },
  taurus:      { trait: 'steady, stubborn, loyal to what is yours', dreams: 'houses, food, things you are afraid to lose', said: 'Taurus. You hold on to what is yours, so watch for houses, food and things slipping out of your hands.' },
  gemini:      { trait: 'two minds, quick, never one thing', dreams: 'doubles: twins, mirrors, two doors, two versions of you', said: 'Gemini. Two of you live in there, so your dreams will show doubles: twins, mirrors, a second door, a second you.' },
  cancer:      { trait: 'soft inside a hard shell, home first', dreams: 'family houses, water, being looked after or looking after', said: 'Cancer. Home is your whole world, so expect old houses, water and family in rooms they never stood in.' },
  leo:         { trait: 'warm, proud, wants to be seen', dreams: 'stages, crowds, being watched or ignored', said: 'Leo. You want to be seen, so your dreams will put you on stages, in crowds, and sometimes in a room where nobody looks.' },
  virgo:       { trait: 'careful, fixing things, hard on yourself', dreams: 'tests, mess, things you can’t get right', said: 'Virgo. You fix things, so your dreams will hand you mess, tests and a task you can’t quite finish.' },
  libra:       { trait: 'fair, torn, keeping the peace', dreams: 'choices, other people’s arguments, two paths', said: 'Libra. You keep the peace, so your dreams will make you choose: two paths, two people, someone else’s fight.' },
  scorpio:     { trait: 'deep, private, all or nothing', dreams: 'secrets, locked rooms, the dead, water at night', said: 'Scorpio. You keep the door shut, so your dreams will open it: secrets, locked rooms, the people who are gone.' },
  sagittarius: { trait: 'restless, honest, always leaving', dreams: 'journeys, trains, foreign places, open roads', said: 'Sagittarius. Part of you is always leaving, so expect trains, airports and places you’ve never been.' },
  capricorn:   { trait: 'serious, climbing, carrying more than you show', dreams: 'buildings, stairs, work, being late', said: 'Capricorn. You carry more than you show, so your dreams will hand you stairs, buildings, work and the clock.' },
  aquarius:    { trait: 'different, cool on the outside, a little apart', dreams: 'strangers, strange cities, flying, being the odd one', said: 'Aquarius. You stand a little apart, so your dreams will fly you over strange cities full of strangers.' },
  pisces:      { trait: 'dreamy, open, feels everything', dreams: 'water, drowning and swimming, dissolving into others', said: 'Pisces. The dreamer of the zodiac. Expect water, a lot of it, and people melting into each other.' },
}

export const BORN_READS: Record<BornWhen, { label: string; said: string; trait: string }> = {
  morning:   { label: 'Born in the morning', trait: 'a day chart, the sun rising: you face outward', said: 'A morning birth: the sun was coming up. You face the world first and think about it later, and your dreams do the thinking for you.' },
  afternoon: { label: 'Born in the afternoon', trait: 'a day chart, the sun high: you live in plain sight', said: 'An afternoon birth, the sun at its highest. You live in plain sight, so your dreams are where you keep what nobody sees.' },
  evening:   { label: 'Born in the evening', trait: 'a night chart, the sun going down: you live between two worlds', said: 'An evening birth, the light going. You live between two worlds, and you’ll remember your dreams more than most.' },
  night:     { label: 'Born at night', trait: 'a night chart, the sun below you: you look inward', said: 'Born at night, with the sun under your feet. Astrologers call it a night chart: you look inward, and your dreams talk loudly.' },
  unknown:   { label: 'Time unknown', trait: '', said: 'Nobody wrote it down. Fine: then the night will tell us.' },
}

export const ORDER_READS: Record<BirthOrder, { label: string; said: string; trait: string }> = {
  only:     { label: 'Only child', trait: 'an only child: at ease with adults, used to your own company', said: 'An only child. You grew up among adults and your own thoughts, so your dreams are crowded with people you had to invent.' },
  eldest:   { label: 'Firstborn', trait: 'the firstborn: responsible, in charge, the one who had to grow up first', said: 'The firstborn. You were in charge before you asked to be, so your dreams will make you carry things, protect people, be late for something important.' },
  middle:   { label: 'Middle child', trait: 'a middle child: the peacemaker, easy to overlook', said: 'A middle child. You keep the peace and get overlooked, so your dreams will put you in crowded rooms where nobody hears you.' },
  youngest: { label: 'The youngest', trait: 'the youngest: the charmer, free, a little looked after', said: 'The youngest. Everyone looked out for you, so your dreams will test you alone: lost, left behind, and finding your own way back.' },
}

export const THEME_LABELS: Record<DreamTheme, string> = {
  chased: 'Being chased', falling: 'Falling', flying: 'Flying', late: 'Being late',
  teeth: 'Teeth falling out', water: 'Water', lost: 'Lost somewhere', dead: 'Someone who died',
}

export const LENS_LABELS: Record<PortraitLens, { label: string; pitch: string; said: string }> = {
  jungian:      { label: 'The depths', pitch: 'Jung: what the dream is balancing in you', said: 'The depths. We’ll read you like Jung would: what your days leave out.' },
  freudian:     { label: 'The unmasking', pitch: 'Freud: what the dream is hiding', said: 'The unmasking. We’ll read you like Freud would: what the dream disguises.' },
  symbolic:     { label: 'The dream book', pitch: 'Old dream books: what the pictures mean', said: 'The dream book. We’ll read you like the old dream books: picture by picture.' },
  neuroscience: { label: 'The lab notes', pitch: 'Sleep science: what your brain was sorting', said: 'The lab notes. We’ll read you like sleep science would: what your brain was sorting.' },
  narrative:    { label: 'The story', pitch: 'The dream as a film: where it turns', said: 'The story. We’ll read your dreams like films: where they turn and how they end.' },
}

/** The sun sign for an ISO date (YYYY-MM-DD), or null */
export function signOf(dob?: string): ZodiacSign | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob ?? '')
  if (!m) return null
  const md = Number(m[2]) * 100 + Number(m[3])
  for (let i = SIGNS.length - 1; i >= 0; i--) {
    // Walk back from pisces; capricorn (Dec 22) is the only sign that crosses the new year
    const [mo, d] = SIGN_STARTS[i]
    if (SIGNS[i] === 'capricorn') { if (md >= 1222 || md < 120) return 'capricorn'; continue }
    const start = mo * 100 + d
    const next = SIGN_STARTS[(i + 1) % 12]
    const end = next[0] * 100 + next[1]
    if (md >= start && (end > start ? md < end : true)) return SIGNS[i]
  }
  return null
}

// ── Understanding spoken answers ────────────────────────────

// Month names after accents are taken off (marca, pazdziernika), English, Polish in every case, Italian
const MONTHS: [RegExp, number][] = [
  [/^(jan(uary)?|stycz\w*|gennaio)$/, 1], [/^(feb(ruary)?|lut\w*|febbraio)$/, 2], [/^(mar(ch)?|marc\w*|marz\w*)$/, 3],
  [/^(apr(il)?|kwie\w*|aprile)$/, 4], [/^(may|maj\w*|maggio)$/, 5], [/^(june?|czerw\w*|giugno)$/, 6],
  [/^(july?|lip\w*|luglio)$/, 7], [/^(aug(ust)?|sierp\w*|agosto)$/, 8], [/^(sept?(ember)?|wrze\w*|settembre)$/, 9],
  [/^(oct(ober)?|pazdziern\w*|ottobre)$/, 10], [/^(nov(ember)?|listopad\w*|novembre)$/, 11], [/^(dec(ember)?|grud\w*|dicembre)$/, 12],
]
const pad = (n: number) => String(n).padStart(2, '0')

/** Number words, English and Polish (no accents), cardinal and ordinal in any case. Order matters: longer stems first. */
type NumWord = { v: number; ord?: boolean; big?: boolean }
const NUMBER_WORDS: [RegExp, NumWord][] = [
  // Polish tens and hundreds before the units they start with
  [/^dwadziescia$/, { v: 20 }], [/^dwudziest\w*$/, { v: 20, ord: true }],
  [/^trzydziesci$/, { v: 30 }], [/^trzydziest\w*$/, { v: 30, ord: true }],
  [/^czterdziesci$/, { v: 40 }], [/^czterdziest\w*$/, { v: 40, ord: true }],
  [/^piecdziesiat$/, { v: 50 }], [/^piecdziesiat\w+$/, { v: 50, ord: true }],
  [/^szescdziesiat$/, { v: 60 }], [/^szescdziesiat\w+$/, { v: 60, ord: true }],
  [/^siedemdziesiat$/, { v: 70 }], [/^siedemdziesiat\w+$/, { v: 70, ord: true }],
  [/^osiemdziesiat$/, { v: 80 }], [/^osiemdziesiat\w+$/, { v: 80, ord: true }],
  [/^dziewiecdziesiat$/, { v: 90 }], [/^dziewiecdziesiat\w+$/, { v: 90, ord: true }],
  [/^dziewiecset\w*$/, { v: 900 }], [/^osiemset\w*$/, { v: 800 }],
  [/^dwutysieczn\w*$/, { v: 2000, ord: true }], [/^tysiac\w*$|^tysiec\w*$/, { v: 1000, big: true }],
  // Polish teens
  [/^jedenascie$/, { v: 11 }], [/^jedenast\w+$/, { v: 11, ord: true }],
  [/^dwanascie$/, { v: 12 }], [/^dwunast\w+$/, { v: 12, ord: true }],
  [/^trzynascie$/, { v: 13 }], [/^trzynast\w+$/, { v: 13, ord: true }],
  [/^czternascie$/, { v: 14 }], [/^czternast\w+$/, { v: 14, ord: true }],
  [/^pietnascie$/, { v: 15 }], [/^pietnast\w+$/, { v: 15, ord: true }],
  [/^szesnascie$/, { v: 16 }], [/^szesnast\w+$/, { v: 16, ord: true }],
  [/^siedemnascie$/, { v: 17 }], [/^siedemnast\w+$/, { v: 17, ord: true }],
  [/^osiemnascie$/, { v: 18 }], [/^osiemnast\w+$/, { v: 18, ord: true }],
  [/^dziewietnascie$/, { v: 19 }], [/^dziewietnast\w+$/, { v: 19, ord: true }],
  // Polish units
  [/^(jeden|jedna|jedno)$/, { v: 1 }], [/^pierwsz\w*$/, { v: 1, ord: true }],
  [/^(dwa|dwie)$/, { v: 2 }], [/^drugi\w*$|^drugiego$/, { v: 2, ord: true }],
  [/^trzy$/, { v: 3 }], [/^trzec\w*$/, { v: 3, ord: true }],
  [/^cztery$/, { v: 4 }], [/^czwart\w*$/, { v: 4, ord: true }],
  [/^piec$/, { v: 5 }], [/^piat\w+$/, { v: 5, ord: true }],
  [/^szesc$/, { v: 6 }], [/^szost\w+$/, { v: 6, ord: true }],
  [/^siedem$/, { v: 7 }], [/^siodm\w+$/, { v: 7, ord: true }],
  [/^osiem$/, { v: 8 }], [/^osm\w+$/, { v: 8, ord: true }],
  [/^dziewiec$/, { v: 9 }], [/^dziewiat\w+$/, { v: 9, ord: true }],
  [/^dziesiec$/, { v: 10 }], [/^dziesiat\w+$/, { v: 10, ord: true }],
  // English
  [/^one$/, { v: 1 }], [/^first$/, { v: 1, ord: true }], [/^two$/, { v: 2 }], [/^second$/, { v: 2, ord: true }],
  [/^three$/, { v: 3 }], [/^third$/, { v: 3, ord: true }], [/^four$/, { v: 4 }], [/^fourth$/, { v: 4, ord: true }],
  [/^five$/, { v: 5 }], [/^fifth$/, { v: 5, ord: true }], [/^six$/, { v: 6 }], [/^sixth$/, { v: 6, ord: true }],
  [/^seven$/, { v: 7 }], [/^seventh$/, { v: 7, ord: true }], [/^eight$/, { v: 8 }], [/^eighth$/, { v: 8, ord: true }],
  [/^nine$/, { v: 9 }], [/^ninth$/, { v: 9, ord: true }], [/^ten$/, { v: 10 }], [/^tenth$/, { v: 10, ord: true }],
  [/^eleven$/, { v: 11 }], [/^eleventh$/, { v: 11, ord: true }], [/^twelve$/, { v: 12 }], [/^twelfth$/, { v: 12, ord: true }],
  [/^thirteen$/, { v: 13 }], [/^thirteenth$/, { v: 13, ord: true }], [/^fourteen$/, { v: 14 }], [/^fourteenth$/, { v: 14, ord: true }],
  [/^fifteen$/, { v: 15 }], [/^fifteenth$/, { v: 15, ord: true }], [/^sixteen$/, { v: 16 }], [/^sixteenth$/, { v: 16, ord: true }],
  [/^seventeen$/, { v: 17 }], [/^seventeenth$/, { v: 17, ord: true }], [/^eighteen$/, { v: 18 }], [/^eighteenth$/, { v: 18, ord: true }],
  [/^nineteen$/, { v: 19 }], [/^nineteenth$/, { v: 19, ord: true }],
  [/^twenty$/, { v: 20 }], [/^twentieth$/, { v: 20, ord: true }], [/^thirty$/, { v: 30 }], [/^thirtieth$/, { v: 30, ord: true }],
  [/^forty$/, { v: 40 }], [/^fifty$/, { v: 50 }], [/^sixty$/, { v: 60 }], [/^seventy$/, { v: 70 }], [/^eighty$/, { v: 80 }], [/^ninety$/, { v: 90 }],
  [/^ninetieth$/, { v: 90, ord: true }], [/^eightieth$/, { v: 80, ord: true }], [/^seventieth$/, { v: 70, ord: true }],
  [/^oh$/, { v: 0 }], [/^hundred$/, { v: 100, big: true }], [/^thousand$/, { v: 1000, big: true }],
]
const numberWord = (w: string): NumWord | null => NUMBER_WORDS.find(([re]) => re.test(w))?.[1] ?? null

/** Spoken numbers to digits: "twelfth of march nineteen ninety" → "12 of march 19 90", "dwa tysiące piątego" → "2005" */
function wordsToDigits(words: string[]): string[] {
  const out: string[] = []
  let run: NumWord[] = []
  const flush = () => {
    if (!run.length) return
    if (run.some(n => n.big || n.v >= 100)) {
      // "tysiąc dziewięćset dziewięćdziesiąt", "two thousand and one": add it all up
      let total = 0, current = 0
      for (const n of run) {
        if (n.big) { current = (current || 1) * n.v; if (n.v >= 1000) { total += current; current = 0 } }
        else current += n.v
      }
      out.push(String(total + current))
    } else {
      // "nineteen ninety", "twenty one": tens take one unit, then a new number starts
      let current: number | null = null
      for (const n of run) {
        if (current !== null && current % 10 === 0 && current >= 20 && n.v < 10 && n.v > 0) current += n.v
        else { if (current !== null) out.push(String(current)); current = n.v }
      }
      if (current !== null) out.push(String(current))
    }
    run = []
  }
  for (const w of words) {
    const n = numberWord(w)
    if (n) {
      const last = run[run.length - 1]
      // An ordinal ends a number ("twelfth", "dwunastego"), except Polish tens before their unit ("dwudziestego pierwszego")
      if (last?.ord && !(last.v % 10 === 0 && last.v >= 20 && last.v < 100 && n.v < 10)) flush()
      run.push(n)
      continue
    }
    if (run.length && w === 'and' && run.some(n => n.big)) continue
    flush()
    out.push(w)
  }
  flush()
  return out
}

/** A birthday from what was said or typed: "21 May 1994", "May 21st, 1994", "21.05.1994", "1994-05-21",
 * "the twelfth of March nineteen ninety", "12 marca 1990", "dwunasty marca dziewięćdziesiątego". Null when unsure. */
export function parseBirthday(said: string, today = new Date()): string | null {
  const t = said.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l')
    .replace(/(\d)\s*-?\s*(st|nd|rd|th|go|ego|ty|tego|ci|ciego|gi|giego)\b/g, '$1')
  let y: number | undefined, mo: number | undefined, d: number | undefined
  const iso = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(t)
  const eu = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/.exec(t)
  if (iso) [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (eu) {
    [d, mo, y] = [Number(eu[1]), Number(eu[2]), Number(eu[3])]
    // 05/21/1994 is American: the month can't be over 12
    if (mo > 12 && d <= 12) [d, mo] = [mo, d]
  } else {
    let tokens = wordsToDigits(t.split(/[^a-z0-9]+/).filter(Boolean))
    // "nineteen ninety" and "19 90" are one year
    if (!tokens.some(w => /^\d{4}$/.test(w))) {
      // Not as the very first words: "nineteen ninety" comes after the day and month
      const at = tokens.findIndex((w, i) => i > 0 && (w === '19' || w === '20') && /^\d{1,2}$/.test(tokens[i + 1] ?? ''))
      if (at >= 0) tokens = [...tokens.slice(0, at), String(Number(tokens[at]) * 100 + Number(tokens[at + 1])), ...tokens.slice(at + 2)]
    }
    const isNum = (w: string) => /^\d+$/.test(w)
    const monthOf = (w: string) => MONTHS.find(([re]) => re.test(w))?.[1]
    // The month word with a number next to it ("I may have been born on 12 March" picks March)
    const months = tokens.map((w, i) => ({ i, m: monthOf(w) })).filter(x => x.m)
    const mAt = months.find(x => [x.i - 2, x.i - 1, x.i + 1, x.i + 2].some(j => isNum(tokens[j] ?? ''))) ?? months[0]
    const at = tokens.map((w, i) => ({ i, n: isNum(w) ? Number(w) : NaN })).filter(x => !Number.isNaN(x.n))
    const year = at.find(x => x.n >= 1000)
    if (mAt) {
      // The day is the number closest to the month ("w piątek 12 marca": 12, not Friday)
      const day = at.filter(x => x !== year && x.n >= 1 && x.n <= 31).sort((p, q) => Math.abs(p.i - mAt.i) - Math.abs(q.i - mAt.i))[0]
      // No full year: a two-digit one after the month ("12th of March 90", "marca dziewięćdziesiątego")
      const y2 = year ?? at.find(x => x !== day && x.i > mAt.i && x.n < 100)
      if (day && y2) [y, mo, d] = [y2.n, mAt.m!, day.n]
    } else if (at.length === 3 && at[2] === year) {
      // "12 3 1990", "dwunasty trzeci tysiąc dziewięćset dziewięćdziesiąt": day, month, year
      [d, mo, y] = at.map(x => x.n)
    }
  }
  if (y === undefined || mo === undefined || d === undefined) return null
  if (y < 100) y += y > today.getFullYear() % 100 ? 1900 : 2000
  const date = new Date(Date.UTC(y, mo - 1, d))
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null
  if (y < 1900 || date.getTime() > today.getTime()) return null
  return `${y}-${pad(mo)}-${pad(d)}`
}

/** Morning, afternoon, evening or night, from words or a clock time ("at 4 in the morning", "7:40 pm", "wieczorem") */
export function parseBornWhen(said: string): BornWhen | null {
  const t = said.toLowerCase()
  if (/(don.?t|do not|no) (know|idea)|not sure|nie wiem|unknown|no clue/.test(t)) return 'unknown'
  const clock = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/.exec(t)
  if (clock && !/\b(19|20)\d{2}\b/.test(clock[0])) {
    let h = Number(clock[1])
    const pm = clock[3]?.startsWith('p') || /evening|night|afternoon|wiecz|po po/.test(t) && h < 12
    if (pm && h < 12) h += 12
    if (/(midnight|północ)/.test(t)) h = 0
    if (h <= 24) {
      if (h >= 5 && h < 12) return 'morning'
      if (h >= 12 && h < 17) return 'afternoon'
      if (h >= 17 && h < 22) return 'evening'
      return 'night'
    }
  }
  if (/night|midnight|dark|nocą|w nocy|północ|notte/.test(t)) return 'night'
  if (/evening|dusk|sunset|wiecz|sera/.test(t)) return 'evening'
  if (/afternoon|noon|lunch|po południu|południe|pomeriggio/.test(t)) return 'afternoon'
  if (/morning|dawn|sunrise|early|rano|rana|świt|mattina/.test(t)) return 'morning'
  return null
}

/** Where they come among brothers and sisters */
export function parseBirthOrder(said: string): BirthOrder | null {
  const t = said.toLowerCase()
  if (/\bonly\b|no (brothers|sisters|siblings)|jedyna\w*|jedynak\w*|figlio unico|figlia unica/.test(t)) return 'only'
  if (/middle|in between|środk\w*|w środku|mezzo|second of (three|four|five)|drug\w* z (trojga|trzech|czworga)/.test(t)) return 'middle'
  if (/youngest|last|baby of|najmłodsz\w*|ostatni\w*|il più piccol|third|trzeci\w*/.test(t)) return 'youngest'
  if (/first|eldest|oldest|older|najstarsz\w*|pierwsz\w*|il primo|la prima|primogenit/.test(t)) return 'eldest'
  if (/second|drug\w*/.test(t)) return /of two|z dwojga|z dwóch/.test(t) ? 'youngest' : 'middle'
  return null
}

const THEME_WORDS: [DreamTheme, RegExp][] = [
  ['chased', /chas|run(ning)? (away|from)|hunted|goni|uciek/],
  ['falling', /fall|falling|spada|upad/],
  ['flying', /fly|flying|float|lata|unosz/],
  ['late', /late|miss(ed|ing)? (the|a) (train|bus|plane|flight|exam)|exam|test|spóźn|egzamin/],
  ['teeth', /teeth|tooth|zęb|zab/],
  ['water', /water|sea|ocean|flood|swim|drown|wod|morz|powód/],
  ['lost', /lost|can.?t find|maze|zgubi|szukam|labirynt/],
  ['dead', /dead|died|passed away|grandm|grandf|zmarł|nieżyj|babci|dziadk/],
]

/** The typical dreams named in an answer */
export function parseThemes(said: string): DreamTheme[] {
  const t = said.toLowerCase()
  return THEME_WORDS.filter(([, re]) => re.test(t)).map(([theme]) => theme)
}

/** The sentences of an answer, so a fact is only read from the sentence that states it */
const sentences = (said: string) => said.toLowerCase().split(/(?<=[.!?;])\s+|\n+|,\s+(?=and |but |i |i'm |i’m )/)

/** Lower case, no accents, straight apostrophes: "Jestem NAJSTARSZĄ" → "jestem najstarsza" */
const plain = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const COUNT: [RegExp, number][] = [
  [/^(two|2|dwojga|dwoch|dwojki|dwie)$/, 2], [/^(three|3|trojga|trzech|trojki)$/, 3], [/^(four|4|czworga|czterech|czworki)$/, 4],
  [/^(five|5|pieciorga|pieciu|piatki)$/, 5], [/^(six|6|szesciorga|szesciu|szostki)$/, 6],
]
const PLACE: [RegExp, number][] = [
  [/^(first|1st|pierwsz\w*)$/, 1], [/^(second|2nd|drug\w*)$/, 2], [/^(third|3rd|trzec\w*)$/, 3], [/^(fourth|4th|czwart\w*)$/, 4], [/^(fifth|5th|piat\w*)$/, 5],
]
const numOf = (table: [RegExp, number][], w: string) => table.find(([re]) => re.test(w))?.[1]

/** "the second of three": first, last or in between */
function placeAmong(t: string): BirthOrder | null {
  const m = /\b(?:i'?m|i am|i was|jestem|bylem|bylam|urodzil\w* sie jako)\s+(?:the\s+|an?\s+)?(\w+)\s+(?:child\s+|kid\s+|one\s+|dzieckiem\s+)?(?:of|out of|among|z|ze|sposrod)\s+(?:the\s+|my\s+|our\s+|naszej\s+)?(\w+)/.exec(t)
  if (!m) return null
  const at = numOf(PLACE, m[1]), of = numOf(COUNT, m[2])
  if (!at || !of || at > of) return null
  return at === 1 ? 'eldest' : at === of ? 'youngest' : 'middle'
}

/** "I have two younger brothers", "mam starszą siostrę": guessed from the brothers and sisters they say they have */
function fromSiblings(t: string): BirthOrder | null {
  // "my sister is older than me", "a brother who's younger than me", "siostra jest starsza ode mnie"
  const thanMe = /\b(brother|sister|sibling|brat\w*|siostr\w*)\b[^.!?]{0,40}\b(older|younger|starsz\w*|mlodsz\w*) (than me|than i am|ode mnie|niz ja)/.exec(t)
    ?? /\b(mam|i have|i've got|i got)\s+(\w+\s+)?(brat\w*|siostr\w*|brother|sister)\b[^.!?]{0,30}\b(jest|is|who is|who's)\s+(older|younger|starsz\w*|mlodsz\w*)/.exec(t)
  const has = /\b(i have|i've got|i got|i've|mam|posiadam)\b/.test(t)
  if (!has && !thanMe) return null
  const said = thanMe?.[0] ?? ''
  const younger = /\b(younger|little|baby) (brother|sister|sibling)s?\b|\bmlodsz\w* (brat|brata|braci|bracia|siostr\w*|rodzenstw\w*)|\b(brat|brata|braci|siostr\w*) mlodsz/.test(t) || /younger|mlodsz/.test(said)
  const older = /\b(older|big|elder) (brother|sister|sibling)s?\b|\bstarsz\w* (brat|brata|braci|bracia|siostr\w*|rodzenstw\w*)|\b(brat|brata|braci|siostr\w*) starsz/.test(t) || /older|starsz/.test(said)
  if (younger && older) return 'middle'
  if (younger) return 'eldest'
  if (older) return 'youngest'
  return null
}

/** "I'm the eldest", "the oldest of my siblings", "only child", "jestem najmłodsza", "z rodzeństwa jestem najstarszy",
 * "I have two younger brothers": a birth order about themselves, never a sibling's */
export function statedBirthOrder(said: string): BirthOrder | null {
  const me = "(?:i'?m|i am|i was|i've always been|i have always been|being|as|me|myself)"
  for (const s of sentences(said)) {
    const t = plain(s)
    // Someone else is the oldest: "my sister is the oldest", "moja siostra jest najstarsza"
    const other = /\b(my|our|his|her|moj\w*|nasz\w*)\s+(\w+\s+)?(brother|sister|sibling|brat\w*|siostr\w*)\s+(is|was|jest|byl\w*)\s+(the\s+)?(oldest|eldest|youngest|najstarsz|najmlodsz)/.test(t)
    if (/\b(an? |the )?only (child|kid|son|daughter)\b|\bno (brothers|sisters|siblings)\b|\b(don't|do not|never) have (any )?(brothers|sisters|siblings)|\bjedyna(k|czk)\w*|\bnie mam (zadnego )?rodzenstwa|\bjedynym dzieckiem/.test(t)) return 'only'
    const among = placeAmong(t)
    if (among) return among
    if (new RegExp(`\\b${me}\\s+(the\\s+|a\\s+)?(middle|in-between|in between) (child|one|kid|sibling|son|daughter)\\b`).test(t) || /\bjestem\s+(\w+\s+)?srodkow\w*|\bsrodkow\w* (dzieck\w*|z rodzenstwa)/.test(t)) return 'middle'
    if (!other) {
      if (new RegExp(`\\b${me}\\s+(also\\s+|actually\\s+)?(the\\s+)?(youngest|baby of the family|last born|last-born|younger one)\\b`).test(t)
        || /\b(youngest|najmlodsz\w*) (of|out of|among|in|z|ze|w) (my |the |our |all |naszej |mojej )?(siblings|brothers|sisters|kids|children|family|two|three|four|five|\d|rodzenstwa|rodzinie|rodziny|dzieci|trojki|dwojki|czworki|trojga|dwojga|czworga)/.test(t)
        || /\bjestem\s+(\w+\s+)?najmlodsz|\bnajmlodsz\w* (dzieckiem|corka|synem)|\bz rodzenstwa\s+(to\s+)?(ja\s+)?(jestem\s+)?najmlodsz/.test(t)) return 'youngest'
      if (new RegExp(`\\b${me}\\s+(also\\s+|actually\\s+)?(the\\s+)?(eldest|oldest|older one|firstborn|first-born|first born|first child|first kid|first one|big (brother|sister))\\b`).test(t)
        || /\b(eldest|oldest) (of|out of|among|in|from) (my |the |our |all )?(siblings|brothers|sisters|kids|children|family|two|three|four|five|\d)/.test(t)
        || /\b(eldest|oldest) (sibling|child|kid|son|daughter)\b/.test(t) && /\b(i'?m|i am|i was)\b/.test(t)
        || /\bjestem\s+(\w+\s+)?(najstarsz|pierworodn)|\b(najstarsz\w* z (rodzenstwa|naszej|mojej|dzieci|trojki|dwojki|czworki|trojga|dwojga|czworga))|\bnajstarsz\w* (dzieckiem|corka|synem)|\bz rodzenstwa\s+(to\s+)?(ja\s+)?(jestem\s+)?najstarsz|\burodzil\w* sie (jako )?pierwsz|\bpierworodn/.test(t)) return 'eldest'
    }
    const guessed = fromSiblings(t)
    if (guessed) return guessed
  }
  return null
}

/** What else an open answer already tells: a birthday, the time and place of birth, birth order, dreams that come back */
export interface WordsFacts { dob?: string; bornWhen?: BornWhen; bornAt?: string; bornPlace?: string; birthOrder?: BirthOrder; themes?: DreamTheme[]; recurring?: string; onMind?: string }

/** "at 23:40", "at 4:15 am", "o 23", "o godzinie 4:30": the clock time of a birth, as HH:MM. Null without one. */
export function clockOfBirth(s: string): string | null {
  const t = plain(s)
  const ampm = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/.exec(t)
  const plainClock = /\bborn\s+(?:at|around|about)\s+(\d{1,2})(?:[:.](\d{2}))?\b(?!\s*(?:years?|months?|weeks?))/.exec(t)
    ?? /\b(?:at|around|about)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:o'?clock|in the (?:morning|evening|afternoon)|at night)/.exec(t)
    ?? /\b(?:o|okolo|kolo)\s+(?:godzinie\s+)?(\d{1,2})(?:[:.](\d{2}))?\b(?!\s*(?:lat|rok|roku|\d))/.exec(t)
  const hhmm = /\b(\d{1,2}):(\d{2})\b/.exec(t)
  const m = ampm ?? hhmm ?? plainClock
  if (!m) return null
  let h = Number(m[1]); const min = Number(m[2] ?? 0)
  if (ampm) { const pm = ampm[3].startsWith('p'); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0 }
  else if (h < 12 && /evening|night|afternoon|wiecz|w nocy|noca|po poludniu/.test(t)) h += 12 * Number(!/w nocy|night|noca/.test(t) || h >= 7)
  if (h > 23 || min > 59) return null
  return `${pad(h)}:${pad(min)}`
}

/** Where they were born, as they said it: "born in Gdańsk", "urodziłam się w Krakowie" (a capitalised place, not a year) */
export function placeOfBirth(s: string): string | null {
  const born = /\bborn\b|\b[Uu]rodzi\p{L}*/u.exec(s)
  if (!born) return null
  const after = s.slice(born.index + born[0].length, born.index + born[0].length + 80)
  const places = after.matchAll(/\b(?:in|w|we)\s+([A-ZÀ-ÝĄĆĘŁŃÓŚŹŻ][\p{L}'-]+(?:[ -][A-ZÀ-ÝĄĆĘŁŃÓŚŹŻ][\p{L}'-]+)?)/gu)
  for (const [, place] of places) {
    // Months and days are not places
    if (/^(January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Styczniu|Lutym|Marcu|Kwietniu|Maju|Czerwcu|Lipcu|Sierpniu|Wrześniu|Październiku|Listopadzie|Grudniu|Poniedziałek|Wtorek|Środę|Czwartek|Piątek|Sobotę|Niedzielę|Nocy)\b/i.test(place)) continue
    return place
  }
  return null
}

/** The words around a phrase, cut to its own clause: "…and I keep dreaming that I'm falling" → "I keep dreaming that I'm falling" */
function dreamClause(said: string, phrase: string): string | undefined {
  const lower = said.toLowerCase()
  const at = lower.indexOf(phrase)
  if (at < 0) return undefined
  const before = lower.slice(0, at)
  const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf('! '), before.lastIndexOf('? '), before.lastIndexOf(', '), before.lastIndexOf(' and '), said.slice(0, at).lastIndexOf(' i '), said.slice(0, at).lastIndexOf(' a '))
  const from = cut < 0 ? 0 : cut + (said.slice(cut).match(/^(\s\S+\s|\S\s)/)?.[0].length ?? 1)
  const rest = said.slice(from)
  const end = rest.search(/[.!?](\s|$)/)
  const clause = (end < 0 ? rest : rest.slice(0, end + 1)).trim()
  return clause ? clip(clause.charAt(0).toUpperCase() + clause.slice(1), 200) : undefined
}

export function factsFromWords(said: string, today = new Date()): WordsFacts {
  const out: WordsFacts = {}
  if (!said.trim()) return out
  const original = said.split(/(?<=[.!?;])\s+|\n+/)
  const all = sentences(said)
  for (const [i, s] of all.entries()) {
    if (/\bborn\b|birthday|urodzi|urodzin|rocznik|\bjestem z (roku )?\d{4}|\bi'?m from (the year )?\d{4}/.test(s)) {
      // A date said in two goes ("I was born on 12 March. In 1990.") is read with the sentence after it
      const dob = parseBirthday(s, today) ?? (all[i + 1] && !/\bborn\b|urodzi/.test(all[i + 1]) ? parseBirthday(`${s} ${all[i + 1]}`, today) : null)
      if (dob && !out.dob) out.dob = dob
      // "born at night", "born at 4 in the morning", "urodziłem się o 23:40": a time of day said with "born", not a year
      const at = /\bborn\b|urodzi/.test(s) ? clockOfBirth(s.replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ')) : null
      if (at && !out.bornAt) out.bornAt = at
      const clock = /\b\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)|\b\d{1,2}:\d{2}\b/.exec(s)
      // "4:30 in the morning" is the morning to the person saying it, even if the books call it night
      const saidPart = /\bborn\b|urodzi/.test(s) ? parseBornWhen(s.replace(/\d+/g, ' ')) : null
      const byClock = at ? parseBornWhen(at) : null
      const when = byClock && saidPart && saidPart !== 'unknown' && (saidPart === 'morning' ? Number(at!.slice(0, 2)) < 12 : true) && (saidPart !== 'morning' || byClock === 'night') ? (saidPart === 'morning' ? 'morning' : byClock)
        : byClock ?? (/\bborn\b|urodzi/.test(s) ? parseBornWhen(clock ? clock[0] : s.replace(/\d+/g, ' ')) : null)
      if (when && when !== 'unknown' && !out.bornWhen && (at || /(morning|afternoon|evening|night|dawn|dusk|noon|midnight|rano|wiecz|w nocy|nocą|po południu|północ)/.test(s))) out.bornWhen = when
    }
    if (/dream|nightmare|śni|sen\b|sny\b|snu\b|koszmar/.test(s)) {
      // "I keep dreaming that…", "ciągle śni mi się…": the dream that comes back
      const again = /keep (on )?(dreaming|having)|recurring|same dream|again and again|over and over|kept dreaming|ciągle (mi )?(się )?śni|wciąż (mi )?(się )?śni|często (mi )?(się )?śni|powtarza|ten sam sen|wraca(jący)? sen|sen,? który wraca/.exec(s)
      // One dream told ("last night I dreamt…", "śniło mi się…") goes to the journal (lib/introSplit), not into the
      // dreams that come to them: its water or falling is not a theme of theirs
      const once = !again && /\bi (dreamt|dreamed)\b|\bi had (a|this|the|such a|one) (\w+ ){0,2}dream\b|\bi was dreaming\b|(prz)?yśnił[oay]? (mi )?się|śniło (mi )?się|miał(em|am) (\S+ ){0,2}sen\b/.test(s)
      const t = once ? [] : parseThemes(s)
      if (t.length) out.themes = [...new Set([...(out.themes ?? []), ...t])]
      if (!out.recurring && again) out.recurring = dreamClause(said, again[0])
    }
  }
  for (const s of original) {
    if (/\bborn\b|urodzi/i.test(s)) { const place = placeOfBirth(s); if (place) { out.bornPlace = place; break } }
  }
  const order = statedBirthOrder(said)
  if (order) out.birthOrder = order
  return out
}

/** Fills the questions still open with what was said, never over an answer already given */
export function fillFacts(p: DreamerProfile, f: WordsFacts): DreamerProfile {
  const out = { ...p }
  if (!out.bornWhen && f.bornWhen) out.bornWhen = f.bornWhen
  if (!out.bornAt && f.bornAt && (!p.bornWhen || p.bornWhen === f.bornWhen)) out.bornAt = f.bornAt
  if (!out.bornPlace && f.bornPlace) out.bornPlace = f.bornPlace
  if (!out.birthOrder && f.birthOrder) out.birthOrder = f.birthOrder
  if (!out.themes?.length && f.themes?.length) out.themes = f.themes
  if (!out.recurring && f.recurring) out.recurring = f.recurring
  if (!out.onMind && f.onMind) out.onMind = f.onMind
  return out
}

/** Picks the follow-up a reader would ask after "tell me about yourself", when the AI isn't there to ask its own */
export function localFollowUp(about: string): string {
  const t = about.toLowerCase()
  if (/\b(dog|cat|horse|pet|pies|psa|kot)\w*/.test(t)) return tr('And the animal you live with: does it sleep near you at night?')
  if (/(girlfriend|boyfriend|wife|husband|partner|married|dziewczyn|chłopak|żon|mąż|narzeczon)/.test(t)) return tr('And the person next to you at night: do they ever turn up in your dreams?')
  if (/(son|daughter|kids|children|baby|syn|córk|dzieci)/.test(t)) return tr('Your children: do you dream about them, or about yourself at their age?')
  if (/(moved|abroad|emigr|another country|new city|przeprowadz|za granic)/.test(t)) return tr('You moved. Where do your dreams take place: here, or back there?')
  if (/(work|job|company|startup|boss|business|prac|firm|szef)/.test(t)) return tr('Work follows a lot of people to bed. Does it follow you?')
  if (/(study|student|school|university|studi|szkoł|uczel)/.test(t)) return tr('Do exams still find you at night, even the ones you already passed?')
  return tr('What do you think about just before you fall asleep?')
}

// ── The questions, in order ─────────────────────────────────

export type OracleStepId = 'about' | 'more' | 'birthday' | 'bornWhen' | 'birthOrder' | 'onMind' | 'recurring' | 'themes' | 'lens'

export interface OracleStep {
  id: OracleStepId
  question: string
  /** Which school asks this, and why: shown small under the question */
  why: string
  kind: 'open' | 'date' | 'choice' | 'multi'
  hint?: string
}

export const ORACLE_STEPS: OracleStep[] = [
  { id: 'about', kind: 'open', question: 'Tell me about yourself.', hint: 'Who you are, what you do, who you live with',
    why: 'Artemidorus, who wrote the oldest dream book we still have, said the same dream means one thing for a sailor and another for a king. So first: who are you?' },
  { id: 'more', kind: 'open', question: '', hint: 'Say whatever comes',
    why: 'A good reader keeps asking. Jung read every dream against the life the dreamer was living right then.' },
  { id: 'birthday', kind: 'date', question: 'When were you born?', hint: 'Say it, like “21 May 1994”',
    why: 'In astrology your sun sign is where a reading starts. People can see your sign, never the date.' },
  { id: 'bornWhen', kind: 'choice', question: 'Were you born in the morning or at night?', hint: 'A time is even better',
    why: 'Astrologers split charts into day and night births. A night chart is said to look inward.' },
  { id: 'birthOrder', kind: 'choice', question: 'Are you the firstborn, a middle one, the youngest, or the only one?',
    why: 'Alfred Adler, who worked with Freud, saw birth order shape how a person meets life, and dreams as rehearsals for it.' },
  { id: 'onMind', kind: 'open', question: 'What’s been on your mind most this month?', hint: 'A person, a decision, a worry',
    why: 'What fills your days fills your nights. Researchers call it the continuity hypothesis; Freud called it the day’s residue.' },
  { id: 'recurring', kind: 'open', question: 'Is there a dream that keeps coming back?', hint: 'Tell it, or skip',
    why: 'Jung thought a dream returns until its message is heard. Threat simulation theory says repeated danger dreams are practice.' },
  { id: 'themes', kind: 'multi', question: 'Which of these come to you at night?',
    why: 'Almost everyone has these. Sleep researchers count them with the Typical Dreams Questionnaire. Yours say what your mind keeps practising.' },
  { id: 'lens', kind: 'choice', question: 'Which reader sounds like you?',
    why: 'Each school reads a dream differently. You’ll get all five; this one opens first.' },
]

export const THEME_SAID: Record<DreamTheme, string> = {
  chased: 'Being chased: something you won’t turn round and face yet.',
  falling: 'Falling: a part of your life where you’ve let go of the rail.',
  flying: 'Flying: you get out from above when the ground gets tight.',
  late: 'Being late: someone is still marking you, and it might be you.',
  teeth: 'Teeth: how you come across, and the fear of losing face.',
  water: 'Water: feelings, and how deep you’re willing to go.',
  lost: 'Lost: a choice you haven’t made, wearing the shape of a building.',
  dead: 'The ones who are gone still visit. That’s rarer than you think.',
}

/**
 * What the reader says back after an answer, before the next question. The AI writes the one after
 * "tell me about yourself"; the rest come from tradition, so they are instant and work offline.
 */
export function remarkAfter(step: OracleStepId, p: DreamerProfile, dob?: string): string {
  switch (step) {
    case 'about':      return tr('Mm. I can already see a few things.')
    case 'more':       return tr('Good. Now let’s ask the stars.')
    case 'birthday': {
      const sign = signOf(dob)
      return sign ? tr(SIGN_READS[sign].said) : tr('Keep your secrets. The night will tell me anyway.')
    }
    case 'bornWhen':   return p.bornWhen ? tr(BORN_READS[p.bornWhen].said) : tr('Then the night will tell us.')
    case 'birthOrder': return p.birthOrder ? tr(ORDER_READS[p.birthOrder].said) : tr('Families are complicated. Fair enough.')
    case 'onMind':     return p.onMind ? tr('Then it will come at night too, in disguise. Watch for it.') : tr('A quiet month. Your dreams won’t be.')
    case 'recurring':  return p.recurring ? tr('That one has been knocking for a while. We’ll listen for it.') : tr('No visitor that keeps coming back. Your dreams are still new.')
    case 'themes':     return p.themes?.length ? tr(THEME_SAID[p.themes[0]]) : tr('None of the usual ones. Interesting.')
    case 'lens':       return p.lens ? tr(LENS_LABELS[p.lens].said) : tr('All five, then.')
  }
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** 1994-05-21 → "21 May 1994" */
export const sayDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  if (uiLang() === 'pl') return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/\s*r\.$/, '')
  return `${Number(m[3])} ${MONTH_NAMES[Number(m[2]) - 1]} ${m[1]}`
}

/** A sign's name to show: "Aries", in Polish "Baran" */
export const signName = (sign: ZodiacSign) => tr(sign[0].toUpperCase() + sign.slice(1))

/**
 * A question that was already answered (earlier in the conversation, or in a past onboarding) is not asked
 * again: the reader checks it instead. Null when this one still has to be asked.
 */
export function confirmLine(step: OracleStepId, p: DreamerProfile, dob?: string): string | null {
  switch (step) {
    case 'birthday':   return !(dob && signOf(dob)) ? null : p.bornPlace ? tr('You were born on {date} in {place}, right?', { date: sayDate(dob), place: p.bornPlace })
      : tr('You were born on {date}, right?', { date: sayDate(dob) })
    case 'bornWhen':   return !p.bornWhen ? null : p.bornWhen === 'unknown' ? tr('Nobody knows what time you were born, right?')
      : p.bornAt ? tr(({ morning: 'You were born at {time}, in the morning, right?', afternoon: 'You were born at {time}, in the afternoon, right?', evening: 'You were born at {time}, in the evening, right?', night: 'You were born at {time}, at night, right?' } as const)[p.bornWhen], { time: p.bornAt.replace(/^0(\d)/, '$1') })
      : tr(({ morning: 'You were born in the morning, right?', afternoon: 'You were born in the afternoon, right?', evening: 'You were born in the evening, right?', night: 'You were born at night, right?' } as const)[p.bornWhen])
    case 'birthOrder': return p.birthOrder ? tr(({ only: 'You’re an only child, right?', eldest: 'You’re the firstborn, right?', middle: 'You’re a middle child, right?', youngest: 'You’re the youngest, right?' } as const)[p.birthOrder]) : null
    case 'onMind':     return p.onMind ? tr('On your mind this month: “{said}” Still true?', { said: clip(p.onMind, 80) }) : null
    case 'recurring':  return p.recurring ? tr('The dream that keeps coming back: “{said}” Right?', { said: clip(p.recurring, 80) }) : null
    case 'themes':     return p.themes?.length ? tr('{themes}. These come to you at night, right?', { themes: p.themes.map(t => tr(THEME_LABELS[t])).join(', ') }) : null
    case 'lens':       return p.lens ? tr('{lens} sounded most like you. Keep it?', { lens: tr(LENS_LABELS[p.lens].label) }) : null
    default:           return null
  }
}

/** The first question from `from` on that still has to be asked: the ones already answered are not asked again
 * (31 Dec 2026, Miki: people said their birthday or their brothers and sisters, and were asked again). -1 when none is left. */
export function firstOpenStep(from: number, p: DreamerProfile, dob?: string): number {
  for (let i = Math.max(0, from); i < ORACLE_STEPS.length; i++) {
    const id = ORACLE_STEPS[i].id
    if (id === 'more' || id === 'about') return i
    if (!confirmLine(id, p, dob)) return i
  }
  return -1
}

// ── Reading the portrait back ───────────────────────────────

export interface PortraitLight { id: 'sign' | 'bornWhen' | 'birthOrder' | 'about' | 'onMind' | 'recurring' | 'lens'; glyph: string; label: string; value?: string; lit: boolean }

const clip = (s: string | undefined, n: number) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}
/** The start of what they said, cut at a word and marked when cut: "I design furniture in Warsaw…" */
const firstWords = (s: string | undefined, max = 44) => {
  const first = (s ?? '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, '')
  if (first.length <= max) return first
  return `${first.slice(0, max).replace(/\s+\S*$/, '')}…`
}

/** The seven lights of the portrait, lit as answers come in */
export function portraitLights(p: DreamerProfile, dob?: string): PortraitLight[] {
  const sign = signOf(dob)
  return [
    { id: 'sign', glyph: sign ? SIGN_GLYPH[sign] : '✶', label: tr('Sign'), value: sign ? signName(sign) : undefined, lit: Boolean(sign) },
    { id: 'bornWhen', glyph: p.bornWhen === 'night' || p.bornWhen === 'evening' ? '☾' : '☀', label: tr('Born'), value: p.bornWhen && p.bornWhen !== 'unknown' ? tr(p.bornWhen[0].toUpperCase() + p.bornWhen.slice(1)) : p.bornWhen ? tr('Unknown') : undefined, lit: Boolean(p.bornWhen) },
    { id: 'birthOrder', glyph: '⁂', label: tr('Family'), value: p.birthOrder ? tr(ORDER_READS[p.birthOrder].label) : undefined, lit: Boolean(p.birthOrder) },
    { id: 'about', glyph: '◐', label: tr('You'), value: p.about ? firstWords(p.about) : undefined, lit: Boolean(p.about) },
    { id: 'onMind', glyph: '◎', label: tr('On your mind'), value: p.onMind ? firstWords(p.onMind) : undefined, lit: Boolean(p.onMind) },
    { id: 'recurring', glyph: '↻', label: tr('Comes back'), value: p.recurring ? firstWords(p.recurring) : p.themes?.length ? tr(THEME_LABELS[p.themes[0]]) : undefined, lit: Boolean(p.recurring || p.themes?.length) },
    { id: 'lens', glyph: '◇', label: tr('Reader'), value: p.lens ? tr(LENS_LABELS[p.lens].label) : undefined, lit: Boolean(p.lens) },
  ]
}

/** How far the portrait is, 0 to 1 */
export const portraitDone = (p: DreamerProfile, dob?: string) => {
  const lights = portraitLights(p, dob)
  return lights.filter(l => l.lit).length / lights.length
}

/**
 * The reveal at the end: what a fortune teller would say, put together from the answers.
 * Plain stereotypes, said with confidence, tied to dreams. Never a prediction.
 */
export function portraitReading(p: DreamerProfile, dob?: string): { headline: string; lines: string[] } {
  const sign = signOf(dob)
  const who = [
    sign && signName(sign),
    p.bornWhen && p.bornWhen !== 'unknown' && tr(({ morning: 'born in the morning', afternoon: 'born in the afternoon', evening: 'born at dusk', night: 'born at night' } as const)[p.bornWhen]),
    p.birthOrder && tr(({ only: 'an only child', eldest: 'the firstborn', middle: 'a middle child', youngest: 'the youngest' } as const)[p.birthOrder]),
  ].filter(Boolean) as string[]
  const headline = who.length ? `${who.join(', ')}.` : tr('Here’s what I see.')
  const lines: string[] = []
  if (sign) lines.push(tr('You’re {trait}. At night that turns into {dreams}.', { trait: tr(SIGN_READS[sign].trait), dreams: tr(SIGN_READS[sign].dreams) }))
  if (p.birthOrder) { const trait = tr(ORDER_READS[p.birthOrder].trait); lines.push(tr('{trait}. It shows in who carries what in your dreams.', { trait: `${trait[0].toUpperCase()}${trait.slice(1)}` })) }
  if (p.onMind) lines.push(tr('Right now “{said}” is on your mind. Expect it at night, in disguise.', { said: clip(p.onMind, 60) }))
  if (p.recurring) lines.push(tr('The dream that keeps coming back (“{said}”) hasn’t been heard yet. We’ll listen for it.', { said: clip(p.recurring, 50) }))
  else if (p.themes?.length) lines.push(tr(p.themes.length > 1 ? '{themes}: your mind keeps practising these.' : '{themes}: your mind keeps practising this.', { themes: p.themes.map(t => tr(THEME_LABELS[t]).toLowerCase()).join(', ') }))
  if (p.lens) lines.push(tr(LENS_LABELS[p.lens].said))
  return { headline, lines: lines.slice(0, 5) }
}

/** The private part a reading gets: a short, clean copy. Never the birthday itself. */
export interface DreamerForReading {
  sign?: ZodiacSign
  bornWhen?: Exclude<BornWhen, 'unknown'>
  birthOrder?: BirthOrder
  about?: string
  more?: string
  onMind?: string
  recurring?: string
  themes?: DreamTheme[]
  lens?: Lens
  notes?: string[]
  form?: PolishForm
  wrong?: string[]
  vague?: string[]
}

export function forReading(p: DreamerProfile | undefined, dob?: string, form?: PolishForm | null): DreamerForReading | undefined {
  const sign = signOf(dob)
  const out: DreamerForReading = {}
  if (sign) out.sign = sign
  if (p?.bornWhen && p.bornWhen !== 'unknown' && BORN.includes(p.bornWhen)) out.bornWhen = p.bornWhen
  if (p?.birthOrder && ORDERS.includes(p.birthOrder)) out.birthOrder = p.birthOrder
  if (p?.about) out.about = clip(p.about, 600)
  if (p?.more?.a) out.more = clip(`${p.more.q} ${p.more.a}`, 400)
  if (p?.onMind) out.onMind = clip(p.onMind, 300)
  if (p?.recurring) out.recurring = clip(p.recurring, 400)
  const themes = (p?.themes ?? []).filter(t => THEMES.includes(t))
  if (themes.length) out.themes = themes
  if (p?.lens && LENSES.includes(p.lens)) out.lens = p.lens
  // The newest things they told the reader count most
  const notes = (p?.notes ?? []).filter(n => typeof n === 'string' && n.trim()).slice(-16)
  if (notes.length) out.notes = notes
  if (form) out.form = form
  const wrong = (p?.wrong ?? []).filter(n => typeof n === 'string' && n.trim()).slice(-10)
  if (wrong.length) out.wrong = wrong
  const vague = (p?.vague ?? []).filter(n => typeof n === 'string' && n.trim()).slice(-6)
  if (vague.length) out.vague = vague
  return Object.keys(out).length ? out : undefined
}

/** A profile with only known values, from whatever was stored */
export function cleanProfile(raw: unknown): DreamerProfile {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const text = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? clip(v, n) : undefined)
  const p: DreamerProfile = {}
  const about = text(r.about, 1200); if (about) p.about = about
  const m = r.more as { q?: unknown; a?: unknown } | undefined
  if (m && typeof m.q === 'string' && typeof m.a === 'string' && m.a.trim()) p.more = { q: clip(m.q, 200), a: clip(m.a, 800) }
  if (BORN.includes(r.bornWhen as BornWhen)) p.bornWhen = r.bornWhen as BornWhen
  if (typeof r.bornAt === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.bornAt)) p.bornAt = r.bornAt
  const bornPlace = text(r.bornPlace, 60); if (bornPlace) p.bornPlace = bornPlace
  if (ORDERS.includes(r.birthOrder as BirthOrder)) p.birthOrder = r.birthOrder as BirthOrder
  const onMind = text(r.onMind, 600); if (onMind) p.onMind = onMind
  const recurring = text(r.recurring, 800); if (recurring) p.recurring = recurring
  if (Array.isArray(r.themes)) { const t = r.themes.filter((x): x is DreamTheme => THEMES.includes(x as DreamTheme)); if (t.length) p.themes = [...new Set(t)] }
  if (LENSES.includes(r.lens as PortraitLens)) p.lens = r.lens as PortraitLens
  if (Array.isArray(r.notes)) { const n = r.notes.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map(x => clip(x, 160)).slice(-MAX_NOTES); if (n.length) p.notes = n }
  if (r.form === 'f' || r.form === 'm') p.form = r.form
  if (Array.isArray(r.wrong)) { const w = r.wrong.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map(x => clip(x, 160)).slice(-MAX_WRONG); if (w.length) p.wrong = w }
  if (Array.isArray(r.vague)) { const v = r.vague.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map(x => clip(x, 160)).slice(-MAX_WRONG); if (v.length) p.vague = v }
  if (r.fits && typeof r.fits === 'object') {
    const whole = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : 0)
    const fits = Object.fromEntries(Object.entries(r.fits as Record<string, { yes?: unknown; no?: unknown; anybody?: unknown }>)
      .map(([k, f]) => [k, { yes: whole(f?.yes), no: whole(f?.no), anybody: whole(f?.anybody) }] as const).filter(([, f]) => answersOf(f) > 0))
    if (Object.keys(fits).length) p.fits = fits as DreamerProfile['fits']
  }
  if (typeof r.updatedAt === 'number') p.updatedAt = r.updatedAt
  return p
}
