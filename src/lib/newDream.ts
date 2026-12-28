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

function generateTitle(transcript: string): string {
  if (!transcript.trim()) return 'Untitled Dream'
  const t = transcript.toLowerCase()

  if (t.match(/\bfly(ing)?\b|\bfloat(ing)?\b|\bsoar(ing)?\b/))       return 'Rising Above'
  if (t.match(/\bfall(ing)?\b|\bfell\b/))                             return 'The Long Fall'
  if (t.match(/\bocean\b|\bwave\b/) && t.match(/\bstand\b|\bwalk\b/)) return 'At the Edge of the Ocean'
  if (t.match(/\bocean\b|\bsea\b|\bunderwater\b/))                    return 'Beneath the Surface'
  if (t.match(/\bchase\b|\bchased\b|\brunning.*away\b/))              return 'Running Through the Dark'
  if (t.match(/\bhouse\b|\bhome\b/) && t.match(/\bchildre?n\b|\bchildhood\b|\bold\b/)) return 'The House I Once Knew'
  if (t.match(/\bhouse\b|\bhome\b|\bhallway\b|\bcorridor\b/))         return 'The House With No Doors'
  if (t.match(/\bschool\b|\bexam\b|\btest\b/))                        return 'The Exam I Never Took'
  if (t.match(/\bforest\b|\btrees?\b|\bwoods?\b/))                    return 'Into the Forest'
  if (t.match(/\bmirror\b|\breflect/))                                 return 'The Mirror'
  if (t.match(/\bdead\b|\bdying\b|\bdeath\b/))                        return 'At the Edge'
  if (t.match(/\bchildre?n\b|\bchildhood\b|\byoung\b.*\bself\b/))     return 'When I Was Small'
  if (t.match(/\btrain\b|\bstation\b/))                               return 'The Train to Nowhere'
  if (t.match(/\bfire\b|\bflame\b/))                                  return 'Everything on Fire'
  if (t.match(/\bstars?\b|\bsky\b|\bspace\b/))                        return 'Among the Stars'
  if (t.match(/\bstranger\b|\bunknown\b/))                            return 'Someone I Didn\'t Know'
  if (t.match(/\bstuck\b|\bcouldn.t move\b|\bparalyz/))               return 'Frozen in Place'
  if (t.match(/\blost\b|\bcouldn.t find\b/))                          return 'Something Lost'
  if (t.match(/\bdeep\b.*\bwater\b|\bsink\b|\bdrown/))               return 'Sinking Down'

  // Fall back: take first 4–5 meaningful words
  const words = transcript.trim().split(/\s+/).filter(w => w.length > 3)
  if (words.length >= 2) {
    return words.slice(0, 4).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ')
  }
  return transcript.trim().slice(0, 40)
}

const DREAM_THUMBNAILS = [
  '/photos/Dream1.jpg', '/photos/Dream2.jpg', '/photos/Dream3.jpg',
  '/photos/Dream4.jpg', '/photos/Dream5.jpg', '/photos/Dream6.jpg',
  '/photos/Dream7.jpg', '/photos/Dream8.jpg',
  '/photos/dream9.jpg', '/photos/dream10.jpg', '/photos/dream11.jpg',
]

// Two dreams saved in the same moment still get an id each
let lastId = 0
const newId = () => String(lastId = Math.max(Date.now(), lastId + 1))

function pickThumbnail(): string {
  return DREAM_THUMBNAILS[Math.floor(Math.random() * DREAM_THUMBNAILS.length)]
}

/** A dream straight from a voice note: titled, tagged and private. The feeling is only set if it was said. */
export function newDream(transcript: string, at = new Date()): Dream {
  const mood = feelingIn(transcript)
  return {
    id: newId(),
    createdAt: at.toISOString(),
    title: generateTitle(transcript),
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
    thumbnailUrl: pickThumbnail(),
  }
}
