// Where a dream reading's ideas come from. A fixed list of real, checked works: the sources shown
// under a reading are picked from here by the reading's school and its parts, never written by the
// model, so no made-up papers can appear. Works for old readings too (plain text ones get the
// school's main sources). Links only where they are stable: a DOI, the publisher or Wikipedia.
// Each DOI was checked against Crossref (title, authors, year) on 30 Dec 2026.
import type { DreamInterpretation, JungianParts, NeuroscienceParts, SymbolicParts } from '../types/dream'

export interface ReadingSource {
  id: string
  title: string
  author: string
  /** A year, or a period for old texts ("2nd century") */
  year: string
  url?: string
}

export const SOURCES = {
  jungSymbols: {
    id: 'jungSymbols', title: 'Man and His Symbols', author: 'C. G. Jung and others', year: '1964',
    url: 'https://en.wikipedia.org/wiki/Man_and_His_Symbols',
  },
  jungArchetypes: {
    id: 'jungArchetypes', title: 'The Archetypes and the Collective Unconscious (Collected Works 9i)', author: 'C. G. Jung', year: '1959',
    url: 'https://en.wikipedia.org/wiki/Jungian_archetypes',
  },
  jungShadow: {
    id: 'jungShadow', title: 'Aion, chapter “The Shadow” (Collected Works 9ii)', author: 'C. G. Jung', year: '1951',
    url: 'https://en.wikipedia.org/wiki/Shadow_(psychology)',
  },
  jungCompensation: {
    id: 'jungCompensation', title: 'General Aspects of Dream Psychology (Collected Works 8)', author: 'C. G. Jung', year: '1948',
  },
  freudDreams: {
    id: 'freudDreams', title: 'The Interpretation of Dreams', author: 'Sigmund Freud', year: '1900',
    url: 'https://en.wikipedia.org/wiki/The_Interpretation_of_Dreams',
  },
  artemidorus: {
    id: 'artemidorus', title: 'Oneirocritica', author: 'Artemidorus of Daldis', year: '2nd century',
    url: 'https://en.wikipedia.org/wiki/Oneirocritica',
  },
  ibnSirin: {
    id: 'ibnSirin', title: 'The dream interpretation tradition attributed to Ibn Sirin', author: 'Muhammad ibn Sirin (attributed)', year: '8th century',
    url: 'https://en.wikipedia.org/wiki/Ibn_Sirin',
  },
  talmud: {
    id: 'talmud', title: 'Babylonian Talmud, tractate Berakhot 55a to 57b', author: 'The Talmudic sages', year: 'c. 500',
    url: 'https://en.wikipedia.org/wiki/Berakhot_(Talmud)',
  },
  zhougong: {
    id: 'zhougong', title: 'Zhougong Jiemeng (the Duke of Zhou dream book)', author: 'Chinese folk tradition', year: 'Tang to Qing dynasties',
  },
  stickgold2001: {
    id: 'stickgold2001', title: 'Sleep, Learning, and Dreams: Off-line Memory Reprocessing', author: 'Stickgold, Hobson, Fosse and Fosse', year: '2001',
    url: 'https://doi.org/10.1126/science.1063530',
  },
  wamsley2011: {
    id: 'wamsley2011', title: 'Memory, Sleep, and Dreaming: Experiencing Consolidation', author: 'Wamsley and Stickgold', year: '2011',
    url: 'https://doi.org/10.1016/j.jsmc.2010.12.008',
  },
  walker2009: {
    id: 'walker2009', title: 'Overnight therapy? The role of sleep in emotional brain processing', author: 'Walker and van der Helm', year: '2009',
    url: 'https://doi.org/10.1037/a0016570',
  },
  revonsuo2000: {
    id: 'revonsuo2000', title: 'The reinterpretation of dreams: An evolutionary hypothesis of the function of dreaming', author: 'Antti Revonsuo', year: '2000',
    url: 'https://doi.org/10.1017/S0140525X00004015',
  },
  zadra2021: {
    id: 'zadra2021', title: 'When Brains Dream: Exploring the Science and Mystery of Sleep', author: 'Zadra and Stickgold', year: '2021',
  },
  barrett1993: {
    id: 'barrett1993', title: 'The “committee of sleep”: A study of dream incubation for problem solving', author: 'Deirdre Barrett', year: '1993',
    url: 'https://doi.org/10.1037/h0094375',
  },
  siclari2017: {
    id: 'siclari2017', title: 'The neural correlates of dreaming', author: 'Siclari, Tononi and others', year: '2017',
    url: 'https://doi.org/10.1038/nn.4545',
  },
  hobson1977: {
    id: 'hobson1977', title: 'The brain as a dream state generator: an activation-synthesis hypothesis', author: 'Hobson and McCarley', year: '1977',
    url: 'https://doi.org/10.1176/ajp.134.12.1335',
  },
  domhoff2017: {
    id: 'domhoff2017', title: 'The invasion of the concept snatchers: the continuity hypothesis', author: 'G. William Domhoff', year: '2017',
    url: 'https://doi.org/10.1037/drm0000047',
  },
  hallVdc: {
    id: 'hallVdc', title: 'The Content Analysis of Dreams', author: 'Hall and Van de Castle', year: '1966',
    url: 'https://dreams.ucsc.edu/Coding/',
  },
  hartmann1998: {
    id: 'hartmann1998', title: 'Dreams and Nightmares: The New Theory on the Origin and Meaning of Dreams', author: 'Ernest Hartmann', year: '1998',
  },
} as const satisfies Record<string, ReadingSource>

export type SourceId = keyof typeof SOURCES

/** One source under a reading, and why it applies (English key, shown through t()) */
export interface CitedSource { source: ReadingSource; why: string }

// Why each source is there, per part of the reading. English is the key for t().
const WHY = {
  jungSymbols: 'Where dream figures are read as archetypes',
  jungArchetypes: 'Defines the archetypes named in “Who appears”',
  jungShadow: 'Jung’s idea of the shadow, used in “Your shadow”',
  jungCompensation: 'Jung’s idea that dreams balance waking life',
  freudWish: 'Dreams as disguised wishes, the dream-work and the day residue',
  artemidorus: 'The oldest surviving dream book, source of the classic symbol meanings',
  ibnSirin: 'Meanings from the Islamic dream interpretation tradition',
  talmud: 'Meanings from the Jewish tradition on dreams',
  zhougong: 'Meanings from the Chinese folk dream book',
  memory: 'Dreams replaying and filing recent memories',
  emotion: 'REM sleep helping to process emotions',
  threat: 'Threat simulation theory: dreams rehearse danger',
  association: 'Dreams linking new memories with older, loosely related ones',
  problem: 'Dreams working on unsolved problems',
  stage: 'Dreaming happens in both REM and non-REM sleep',
  activation: 'The brain building a story out of activity during REM sleep',
  continuity: 'The continuity hypothesis: dreams carry waking concerns',
  content: 'The standard method for counting characters, settings and actions in dreams',
  hartmann: 'Dreams as pictures of the dreamer’s main emotional concern',
} as const

const cite = (id: SourceId, why: keyof typeof WHY): CitedSource => ({ source: SOURCES[id], why: WHY[why] })

// Symbol traditions the model names in "lore", matched to a checked work. Anything else is not cited.
const TRADITIONS: [RegExp, SourceId, keyof typeof WHY][] = [
  [/artemid/i, 'artemidorus', 'artemidorus'],
  [/ibn\s*s[iī]r[iī]n/i, 'ibnSirin', 'ibnSirin'],
  [/talmud|berakh?ot/i, 'talmud', 'talmud'],
  [/zhou|zhougong/i, 'zhougong', 'zhougong'],
]

const MAX = 4

/** The sources behind one reading, most relevant first. Empty when nothing fits. */
export function sourcesFor(interp: Pick<DreamInterpretation, 'framework' | 'parts'>): CitedSource[] {
  const out: CitedSource[] = []
  const add = (c: CitedSource) => { if (!out.some(x => x.source.id === c.source.id)) out.push(c) }
  const p = interp.parts

  switch (interp.framework) {
    case 'jungian': {
      const j = p as JungianParts | undefined
      add(cite('jungSymbols', 'jungSymbols'))
      if (!j || j.figures?.length) add(cite('jungArchetypes', 'jungArchetypes'))
      if (!j || j.shadow) add(cite('jungShadow', 'jungShadow'))
      if (!j || j.compensation?.waking) add(cite('jungCompensation', 'jungCompensation'))
      break
    }
    case 'freudian':
      add(cite('freudDreams', 'freudWish'))
      break
    case 'symbolic': {
      const s = p as SymbolicParts | undefined
      const named = (s?.symbols ?? []).flatMap(x => x.lore ?? []).map(l => l.source)
      for (const [re, id, why] of TRADITIONS) if (named.some(n => re.test(n))) add(cite(id, why))
      // The classic dream book underlies most symbol readings; it is the fallback when none was named
      if (!out.length) add(cite('artemidorus', 'artemidorus'))
      break
    }
    case 'neuroscience': {
      const n = p as NeuroscienceParts | undefined
      if (!n) {
        add(cite('walker2009', 'emotion'))
        add(cite('stickgold2001', 'memory'))
        add(cite('hobson1977', 'activation'))
        break
      }
      for (const x of n.processes ?? []) {
        if (x.kind === 'memory') add(cite('stickgold2001', 'memory'))
        if (x.kind === 'emotion') add(cite('walker2009', 'emotion'))
        if (x.kind === 'threat') add(cite('revonsuo2000', 'threat'))
        if (x.kind === 'association') add(cite('zadra2021', 'association'))
        if (x.kind === 'problem') add(cite('barrett1993', 'problem'))
      }
      if (n.stage?.stage === 'nrem' || n.stage?.stage === 'unclear') add(cite('siclari2017', 'stage'))
      else if (n.charge === 'high') add(cite('walker2009', 'emotion'))
      if (out.length < 2) add(cite('wamsley2011', 'memory'))
      break
    }
    case 'narrative': {
      add(cite('domhoff2017', 'continuity'))
      add(cite('hartmann1998', 'hartmann'))
      add(cite('hallVdc', 'content'))
      break
    }
  }
  return out.slice(0, MAX)
}

/** The English "why" lines, for the Polish dictionary and tests */
export const WHY_LINES: readonly string[] = Object.values(WHY)
