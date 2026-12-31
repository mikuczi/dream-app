// Turns every schools/<name>/SKILL.md into what the server and the app read:
//   backend/schools/skills.js     how each school works, for Claude's instructions
//   src/data/schoolSkills.ts      names, first question and evidence, for the app
// The SKILL.md files are the only place to change anything. Then run: npm run schools   (in backend/)
// test/schools.test.js fails when somebody forgot.
//
// It is written into code instead of read from disk, because Vercel only ships files it can see being imported.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SCHOOLS = new URL('../schools/', import.meta.url)
export const SERVER_FILE = new URL('skills.js', SCHOOLS)
export const APP_FILE = new URL('../../src/data/schoolSkills.ts', import.meta.url)
const EVIDENCE = ['strong', 'mixed', 'weak', 'tradition']
// Where the method ends: these sections are for people, not for Claude
const FOR_PEOPLE = /^## (Evidence|Sources)\b/m

/** The front matter of a SKILL.md: `key: value` lines, and one level of `metadata:` under it */
export function parseSkill(text, folder) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)
  if (!m) throw new Error(`${folder}: no front matter`)
  const front = {}, meta = {}
  for (const line of m[1].split('\n')) {
    const kv = /^(\s*)([a-z-]+):\s*(.*)$/.exec(line)
    if (!kv) { if (line.trim()) throw new Error(`${folder}: can't read "${line}"`); continue }
    const value = kv[3].replace(/^"(.*)"$/, '$1').trim()
    if (kv[1]) meta[kv[2]] = value
    else if (kv[2] !== 'metadata') front[kv[2]] = value
  }
  // The rules of the Agent Skills format, so the folders also work as skills in Claude itself
  if (front.name !== folder) throw new Error(`${folder}: name has to be the folder's name`)
  if (!front.description || front.description.length > 1024) throw new Error(`${folder}: description missing or too long`)
  const cut = m[2].search(FOR_PEOPLE)
  return { ...front, meta, method: (cut < 0 ? m[2] : m[2].slice(0, cut)).trim(), body: m[2] }
}

export function readSkills() {
  return readdirSync(SCHOOLS, { withFileTypes: true })
    .filter(d => d.isDirectory() && existsSync(new URL(`${d.name}/SKILL.md`, SCHOOLS)))
    .map(d => parseSkill(readFileSync(new URL(`${d.name}/SKILL.md`, SCHOOLS), 'utf8'), d.name))
}

const need = (skill, key) => {
  if (!skill.meta[key]) throw new Error(`${skill.name}: metadata "${key}" is missing`)
  return skill.meta[key]
}

/** `first-stop: "the answer | what the reader says instead of reading"` */
function stopOf(k) {
  if (!k.meta['first-stop']) return {}
  const [on, say] = k.meta['first-stop'].split('|').map(x => x.trim())
  if (!say || !(k.meta['first-quick'] ?? '').split('|').some(q => q.trim() === on)) throw new Error(`${k.name}: first-stop has to start with one of the first-quick answers`)
  return { stop: { on, say } }
}

export function build(skills = readSkills()) {
  const method = skills.find(k => k.name === 'reading-a-dream')
  const schools = skills.filter(k => k !== method).sort((a, b) => Number(need(a, 'order')) - Number(need(b, 'order')))
  for (const k of schools) if (!EVIDENCE.includes(need(k, 'evidence'))) throw new Error(`${k.name}: evidence is one of ${EVIDENCE.join(', ')}`)
  const note = '// Made from the SKILL.md files by backend/scripts/build-schools.mjs (npm run schools). Don\'t edit here.\n'

  const server = `${note}
/** How to read any dream, whichever school (schools/reading-a-dream/SKILL.md) */
export const METHOD = ${JSON.stringify(method.method)}

/** By the id the app uses. method: what Claude is told about how the school works. */
export const SKILLS = {
${schools.map(k => `  ${need(k, 'id')}: ${JSON.stringify({ name: k.name, label: need(k, 'label'), description: k.description, method: k.method })},`).join('\n')}
}
`
  const app = `${note}
/** How well research supports a school: strong, mixed, weak, or a tradition that never claimed to be science */
export type Evidence = ${EVIDENCE.map(e => `'${e}'`).join(' | ')}

export interface SchoolSkill {
  id: string
  /** Its name on a card */
  label: string
  /** On the button */
  chip: string
  /** What the dreamer says when they tap it */
  ask: string
  /** While its reading is written */
  wait: string
  when: string
  /** The one question this school asks of every dream */
  question: string
  looksAt: string
  /** What it has to know before it can say anything, in the reader's words */
  needs: string
  /** Asked once before its reading, when the dreamer hasn't said anything about this dream yet. stop: the answer after which nothing is read, and what is said instead. */
  first?: { ask: string; quick: string[]; stop?: { on: string; say: string } }
  evidence: Evidence
  evidenceLine: string
}

export const SCHOOL_SKILLS: SchoolSkill[] = ${JSON.stringify(schools.map(k => ({
    id: need(k, 'id'), label: need(k, 'label'), chip: need(k, 'chip'), ask: need(k, 'ask'), wait: need(k, 'wait'), when: need(k, 'when'),
    question: need(k, 'question'), looksAt: need(k, 'looks-at'), needs: need(k, 'needs'),
    ...(k.meta['first-ask'] ? { first: { ask: k.meta['first-ask'], quick: (k.meta['first-quick'] ?? '').split('|').map(q => q.trim()).filter(Boolean), ...stopOf(k) } } : {}),
    evidence: need(k, 'evidence'), evidenceLine: need(k, 'evidence-line'),
  })), null, 2)}
`
  return { server, app }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { server, app } = build()
  writeFileSync(SERVER_FILE, server)
  writeFileSync(APP_FILE, app)
  console.log('schools/skills.js and src/data/schoolSkills.ts written')
}
