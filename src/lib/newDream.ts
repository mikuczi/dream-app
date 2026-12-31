// Turns what somebody said into a saved dream, with nothing left to fill in.
import type { Dream, DreamMood } from '../types/dream'

// Only words that name a feeling, in English, German and Polish. "It was dark" isn't fear.
const FEELINGS: [DreamMood, RegExp][] = [
  ['scary', /nightmare|terrif|\bscared\b|\bscary\b|frighten|\bafraid\b|\bhorror|albtraum|alptraum|gruselig|hatte angst|koszmar|przeraż|strasznie się bał|bał(am|em) się/iu],
  ['anxious', /\banxious|\bpanic|\bnervous|\bworried|\bstressed|\bstressful|nervös|panik|gestresst|zestresowan|zdenerwowan|niepoko/iu],
  ['joyful', /\bhappy\b|\bjoy|\bdelighted|\bso much fun|glücklich|fröhlich|szczęśliw|radosn/iu],
  ['peaceful', /\bpeaceful|\bcalm\b|\bserene|friedlich|\bruhig|spokojn/iu],
  ['strange', /\bweird|\bstrange|\bbizarre|\bsurreal|seltsam|merkwürdig|dziwn/iu],
]
const NOT = /(\bnot|n['’]t|\bnever|\bnicht|\bnie)( \S+)?\s*$/iu

/** The feeling somebody named while telling the dream, or null if they didn't */
export function feelingIn(said: string): DreamMood | null {
  return FEELINGS.find(([, words]) => {
    const at = said.search(words)
    return at >= 0 && !NOT.test(said.slice(Math.max(0, at - 24), at))
  })?.[0] ?? null
}

export const ALL_SYMBOLS = [
  'Water', 'House', 'Flying', 'Falling', 'Being chased', 'Animals',
  'Family', 'Childhood', 'Mirror', 'Forest', 'Stars', 'Darkness',
  'Light', 'Time', 'Journey', 'Transformation', 'People', 'Death',
  'Fire', 'Ocean', 'School', 'Recurring',
]

const SYMBOL_KEYWORDS: Record<string, string[]> = {
  'Water':         ['water', 'ocean', 'sea', 'river', 'lake', 'rain', 'flood', 'swim', 'swimming', 'swam', 'underwater', 'wave', 'shore', 'pool', 'stream'],
  'House':         ['house', 'home', 'room', 'door', 'window', 'hallway', 'corridor', 'building', 'apartment', 'upstairs'],
  'Flying':        ['fly', 'flying', 'float', 'soar', 'hover', 'wings', 'levitate', 'levitated', 'levitating', 'flew'],
  'Falling':       ['fall', 'fell', 'falling', 'drop', 'plummet', 'tumble', 'plunge'],
  'Being chased':  ['chase', 'chased', 'chasing', 'running away', 'running from', 'ran away', 'ran from', 'escape', 'escaped', 'escaping', 'fleeing', 'fled', 'pursued', 'hunted', 'following me', 'followed me', 'after me'],
  'Animals':       ['dog', 'cat', 'bird', 'snake', 'wolf', 'horse', 'animal', 'creature', 'bear', 'lion', 'deer', 'fish'],
  'Family':        ['family', 'mother', 'father', 'sister', 'brother', 'parent', 'mom', 'dad', 'grandmother', 'grandfather'],
  'Childhood':     ['child', 'childhood', 'young', 'little', 'school', 'kid', 'baby', 'past', 'memory', 'grew up'],
  'Mirror':        ['mirror', 'reflection', 'reflect', 'glass', 'duplicate'],
  'Forest':        ['forest', 'tree', 'wood', 'woods', 'garden', 'nature', 'jungle', 'path through'],
  'Stars':         ['star', 'moon', 'sky', 'night sky', 'space', 'universe', 'cosmos', 'celestial', 'planet'],
  'Darkness':      ['dark', 'darkness', 'shadow', 'black', 'night', 'hidden'],
  'Light':         ['light', 'bright', 'glow', 'shine', 'luminous', 'radiant', 'golden'],
  'Time':          ['time', 'clock', 'watch', 'late', 'early', 'future', 'past', 'suddenly', 'years ago'],
  'Journey':       ['travel', 'journey', 'road', 'path', 'walk', 'drive', 'train', 'car', 'bus', 'trip'],
  'Transformation':['change', 'transform', 'morph', 'become', 'turn into', 'shift'],
  'People':        ['person', 'people', 'stranger', 'someone', 'friend', 'crowd', 'woman', 'man'],
  'Death':         ['death', 'dead', 'dying', 'die', 'funeral', 'grave', 'coffin'],
  'Fire':          ['fire', 'flame', 'burn', 'burning', 'smoke', 'heat', 'torch'],
  'Ocean':         ['ocean', 'sea', 'wave', 'tide', 'deep water', 'underwater', 'abyss'],
  'School':        ['school', 'exam', 'test', 'classroom', 'teacher', 'study', 'university', 'class'],
  'Recurring':     [],
}

function detectSymbols(transcript: string): string[] {
  // Teeth that fell out are not a fall
  const lower = transcript.toLowerCase().replace(/\b(fall(ing)?|fell) (out|asleep)\b/g, '')
  const found: string[] = []
  for (const [symbol, keywords] of Object.entries(SYMBOL_KEYWORDS)) {
    if (symbol === 'Recurring') continue
    // Whole words only, so "location" is not a cat and "search" is not the sea
    if (keywords.some(kw => new RegExp(`\\b${kw}(s|es|ed|ing)?\\b`).test(lower))) {
      found.push(symbol)
    }
  }
  // Return top 5 most relevant
  return found.slice(0, 6)
}

// ── Titles ────────────────────────────────────────────────
// The first guess is only there until the reader names the dream (dream chat or reading). It never
// takes the opening words in Title Case ("Śniło Grałem Zamiast Samochodu"): it drops "I dreamt that",
// keeps the first thing that happened, and is written in sentence case in the dream's own language.

type Lang = 'pl' | 'de' | 'en'

/** Which language the dream was told in, from its words */
export function dreamLanguage(text: string): Lang {
  const t = ` ${text.toLowerCase()} `
  const pl = (t.match(/[ąćęłńśźż]/g)?.length ?? 0) + (t.match(/ (się|że|był|była|było|nie|jak|mnie|mi|jest|który|która|potem|bardzo) /g)?.length ?? 0) * 2
  const de = (t.match(/[äöüß]/g)?.length ?? 0) + (t.match(/ (ich|und|nicht|dass|war|habe|mein|meine|der|die|das) /g)?.length ?? 0) * 2
  const en = (t.match(/ (i|the|and|was|that|my|of|to|it|in) /g)?.length ?? 0) * 2
  if (pl > en && pl >= de && pl > 0) return 'pl'
  if (de > en && de > 0) return 'de'
  return 'en'
}

// Ways of starting to tell a dream that say nothing about it
// (\b only knows a–z, so "się" and "śnie" need their own word end)
const END = '(?![\\p{L}\\p{N}])\\s*[,.:;–—-]?\\s*'
const then = (words: string) => `(?:(?:${words})${END})?`
const FILLER: RegExp[] = [
  `(no|więc|okej|ok|dobra|so|okay|um+|uh+|well|also|ähm)${END}`,
  `(dzisiaj|dziś|wczoraj|tej nocy|w nocy|ostatnio|last night|tonight|today|heute nacht|letzte nacht)${END}`,
  `(mi\\s+)?(śniło|śnił|śniła|śniły|przyśniło|przyśnił|przyśniła)(\\s+mi)?\\s+się${END}${then('o tym,?\\s*że|że|jak|iż|o')}`,
  `miał(em|am)\\s+(taki\\s+|dziwny\\s+|ciekawy\\s+)?sen${END}${then('w którym|o tym,?\\s*że|że|o')}`,
  `(w|we)\\s+(moim\\s+|tym\\s+)?śnie${END}`,
  `i\\s+(had\\s+(a|this|the)\\s+(\\w+\\s+)?dream|dreamt|dreamed|was dreaming)(\\s+last night)?${END}${then('that|about|of|where|in which')}`,
  `in\\s+(my|the|this)\\s+dream${END}`,
  `ich\\s+(habe\\s+geträumt|träumte|hatte\\s+(einen|so einen)\\s+traum)${END}${then('dass|von|wie')}`,
  `im\\s+traum${END}`,
].map(f => new RegExp(`^${f}`, 'iu'))

/** The dream without "I dreamt that" and the like in front */
export function withoutFiller(text: string): string {
  let rest = text.trim()
  for (let again = true; again;) {
    again = false
    for (const f of FILLER) {
      const next = rest.replace(f, '')
      if (next !== rest) { rest = next.trim(); again = true }
    }
  }
  return rest
}

// Where the first thing that happened ends
const CLAUSE_END = /[.!?;:,—–(]|\s(ale|a potem|i potem|potem|kiedy|gdy|bo|ponieważ|więc|but|and then|then|when|because|so|aber|und dann|dann|als|weil)\s/iu
// Words a title doesn't end on
const LOOSE_END = /^(i|a|w|we|z|ze|na|do|o|od|po|za|że|się|to|ten|ta|jak|i|the|an?|of|to|in|on|at|and|or|with|my|was|were|is|und|der|die|das|ein|eine|in|im|mit|zu|von|mein|meine)$/iu

/** Sentence case: the first letter up, every other word as it was said (so GTA and Warszawa stay) */
const sentenceCase = (words: string[]) => words.map((w, i) => (i === 0 ? w[0].toLocaleUpperCase() + w.slice(1) : w)).join(' ')

const UNTITLED: Record<Lang, string> = { pl: 'Sen bez tytułu', de: 'Traum ohne Titel', en: 'Untitled dream' }

/** The first guess at a title, from what was said: 2 to 6 words, in the dream's language */
export function generateTitle(transcript: string): string {
  const lang = dreamLanguage(transcript)
  const told = withoutFiller(transcript.replace(/\s+/g, ' ').replace(/^["“„'«]+/, ''))
  if (!told) return UNTITLED[lang]
  const all = told.split(' ').filter(Boolean)
  let words = told.split(CLAUSE_END)[0].trim().split(' ').filter(Boolean)
  if (words.length < 2) words = all.slice(0, 5)
  words = words.slice(0, 6)
  while (words.length > 2 && LOOSE_END.test(words[words.length - 1])) words.pop()
  words = words.map(w => w.replace(/[.,!?;:"“”„'«»)]+$/u, '')).filter(Boolean)
  if (!words.length) return UNTITLED[lang]
  const title = sentenceCase(words)
  return title.length > 48 ? title.slice(0, 48).replace(/\s+\S*$/, '') : title
}

/**
 * A title written by the reader, tidied: no quotation marks, no "Śniło mi się" in front, and in Polish
 * (and German) not Every Word Capitalised. Names the dreamer said with a capital letter keep theirs.
 */
export function tidyTitle(title: string, transcript = ''): string {
  let tidy = title.trim().replace(/^["“„'«]+|["”'»]+$/gu, '').replace(/\s+/g, ' ').replace(/[.]+$/, '').trim()
  const lang = dreamLanguage(`${transcript} ${tidy}`)
  const bare = withoutFiller(tidy)
  if (bare && bare !== tidy && bare.split(' ').length >= 2) tidy = bare[0].toLocaleUpperCase() + bare.slice(1)
  if (lang === 'en') return tidy
  const words = tidy.split(' ')
  const capital = (w: string) => /^\p{Lu}/u.test(w)
  if (words.length < 2 || !words.slice(1).every(w => capital(w) || !/\p{L}/u.test(w))) return tidy
  // Words the dreamer said with a capital letter inside a sentence are names: they keep it
  const names = new Set((transcript.match(/(?<![.!?]\s|^)\b\p{Lu}[\p{L}]*/gu) ?? []).map(w => w.toLocaleLowerCase()))
  return words.map((w, i) => {
    if (i === 0 || w.length > 1 && w === w.toLocaleUpperCase()) return w
    const low = w.toLocaleLowerCase()
    return names.has(low.replace(/[^\p{L}]/gu, '')) ? w : low
  }).join(' ')
}

/** A first guess made before the new rules: every first guess is replaced by a better one, typed titles never */
export function betterQuickTitle(dream: Pick<Dream, 'title' | 'quickTitle' | 'transcript'>): string | null {
  if (dream.quickTitle !== true || !dream.transcript?.trim()) return null
  const guess = generateTitle(dream.transcript)
  return guess !== dream.title && OLD_GUESS(dream.title, dream.transcript) ? guess : null
}

// The old first guesses: a fixed English phrase, or the first long words in Title Case
const OLD_PHRASES = new Set(['Untitled Dream', 'Rising Above', 'The Long Fall', 'At the Edge of the Ocean', 'Beneath the Surface', 'Running Through the Dark', 'The House I Once Knew', 'The House With No Doors', 'The Exam I Never Took', 'Into the Forest', 'The Mirror', 'At the Edge', 'When I Was Small', 'The Train to Nowhere', 'Everything on Fire', 'Among the Stars', 'Someone I Didn\'t Know', 'Frozen in Place', 'Something Lost', 'Sinking Down'])
function OLD_GUESS(title: string, transcript: string): boolean {
  if (OLD_PHRASES.has(title)) return true
  const words = transcript.trim().split(/\s+/).filter(w => w.length > 3)
  return words.length >= 2 && title === words.slice(0, 4).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ')
}

/**
 * Is this still the app's own guess, so the dream should be named (App.tsx asks the server)? Dreams from before
 * guesses were marked count too, but only when the title is exactly a guess: a title somebody typed always stays.
 */
export function needsTitle(dream: Pick<Dream, 'title' | 'quickTitle' | 'transcript'>): boolean {
  const said = dream.transcript?.trim() ?? ''
  if (dream.quickTitle === false || said.split(/\s+/).length < 4) return false
  return dream.quickTitle === true || dream.title === generateTitle(said) || OLD_GUESS(dream.title, said)
}

/** The title a reading gives a dream. Only a first guess is replaced: a title somebody chose, or an older dream's, stays. */
export function titleFromReading(dream: Pick<Dream, 'quickTitle'> & { transcript?: string }, written: string): Pick<Dream, 'title' | 'quickTitle'> | null {
  const title = written.trim() ? tidyTitle(written, dream.transcript) : ''
  return dream.quickTitle && title ? { title, quickTitle: false } : null
}

// Two dreams saved in the same moment still get an id each
let lastId = 0
const newId = () => String(lastId = Math.max(Date.now(), lastId + 1))

/** A dream straight from a voice note: titled, tagged and private. The feeling is only set if it was said. */
export function newDream(transcript: string, at = new Date()): Dream {
  const mood = feelingIn(transcript)
  return {
    id: newId(),
    createdAt: at.toISOString(),
    title: generateTitle(transcript),
    quickTitle: true,
    transcript,
    ...(mood && { mood }),
    lucid: /\b(lucid|knew (that )?i was dreaming|realised i was dreaming|realized i was dreaming)\b/i.test(transcript),
    clarity: 3,
    recurring: false,
    tags: detectSymbols(transcript),
    sleepQuality: 3,
    visibility: 'private',
    inStory: false,
    inFeed: false,
  }
}
