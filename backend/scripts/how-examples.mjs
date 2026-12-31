// Records the three examples of how.html: made-up dreamers, real answers. Needs how-server.mjs running.
// Run from the project folder: node --experimental-strip-types backend/scripts/how-examples.mjs [id …] [--keep]
// The reader asks something else each time, so read its questions first, make the answers below fit, then run with --keep:
// that keeps the recorded question and records everything after it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { analyse, firstSchools, openDream, readThrough } from '../../src/how/run.ts'

const FILE = new URL('../../src/how/examples.json', import.meta.url)
const PORT = process.env.MOCK_PORT ?? 5261
const post = async (path, body) => {
  const res = await fetch(`http://localhost:${PORT}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer local' }, body: JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw new Error(`${path}: ${data.error}`)
  return data
}

const dream = (day, title, transcript, more = {}) => ({
  id: `${day}-${title}`, createdAt: `2026-12-${String(day).padStart(2, '0')}T06:40:00Z`, title, transcript,
  lucid: false, clarity: 3, recurring: false, tags: [], sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false, ...more,
})

const EXAMPLES = [
  {
    id: 'kitchen', name: 'The flooded kitchen', madeUp: true,
    who: 'Runs a ceramics studio with a sister. The youngest of three. Thinking about a bigger lease.',
    dob: '1990-06-02',
    profile: { about: 'I run a small ceramics studio with my sister. I’m the youngest of three, and people still explain things to me.', birthOrder: 'youngest', onMind: 'Whether to sign the lease for a bigger space in February', themes: ['late', 'water'], notes: ['Has a sister who does the books'] },
    dream: dream(30, 'Water in the kitchen', 'I was in my grandmother’s house and the kitchen was under water, up to my knees, but warm. My sister was putting plates on the top shelf and told me to hand them up to her. I kept dropping them, and they didn’t break, they just floated away. Then the doorbell rang and I knew it was somebody with the contract. I went to look for the door but the corridor just kept going, and I woke up before I got there.'),
    earlier: [
      dream(27, 'The late train', 'I was running for a train with a kiln on a trolley and I was late, and everybody on the platform watched me.', { mood: 'anxious', tags: ['train', 'kiln'] }),
      dream(22, 'Pool under the studio', 'There was a swimming pool under the floor of the studio and the water came up through the boards.', { mood: 'strange', tags: ['water', 'studio'] }),
      dream(18, 'Grandmother’s stairs', 'I was in my grandmother’s house again, on the stairs, and somebody upstairs was calling me but not by my name.', { mood: 'strange', tags: ['house', 'stairs'] }),
      dream(11, 'Swimming home', 'I swam home along the street because the river had come over, and it was quite nice.', { mood: 'peaceful', tags: ['water', 'river'] }),
      dream(6, 'The wrong bowl', 'I had to show a bowl to a room full of people and it was somebody else’s bowl.', { mood: 'anxious', tags: ['bowl'] }),
    ],
    answer: 'Like it was being decided without me. On Monday my sister said yes to the landlord for a viewing and only told me afterwards.',
    schools: 3,
  },
  {
    id: 'dzialka', name: 'Działka pełna ludzi (in Polish)', madeUp: true,
    who: 'Told in Polish, long, with four names in it. Nothing else is known about this person yet.',
    dream: dream(29, 'Działka', 'Śniło mi się, że jestem na działce u babci, ale działka była ogromna, jak lotnisko. Przy stole siedzieli Kasia, Marek i pan Zbyszek i grali w karty, a Bartek chodził dookoła i liczył krzesła. Nikt nie powiedział mi, w co grają. Marek podał mi swoje karty i powiedział, żebym za niego dograła, bo on musi już jechać. Popatrzyłam na te karty i na wszystkich był ten sam obrazek, dom z zapalonym światłem. Kasia powiedziała, że teraz moja kolej, i wszyscy się na mnie patrzyli. Chciałam zapytać o zasady, ale nie miałam głosu. Pan Zbyszek się śmiał, ale tak życzliwie. Potem zrobiło się ciemno, Bartek powiedział, że brakuje jednego krzesła, i wszyscy zaczęli wstawać i szukać, a ja zostałam sama przy stole z tymi kartami. Pomyślałam, że jak teraz którąś położę, to już będzie na poważnie. I wtedy się obudziłam.'),
    earlier: [],
    answer: 'Marek to mój szef, odchodzi w styczniu i chyba ja mam przejąć zespół. Kasia i Bartek są z pracy, a pan Zbyszek to był sąsiad dziadków.',
    schools: 3,
  },
  {
    id: 'stairwell', name: 'The man on the stairs', madeUp: true,
    who: 'A bad dream that keeps coming back. Works nights in a hospital pharmacy.',
    profile: { about: 'I work nights in a hospital pharmacy and I live alone since the autumn.', onMind: 'Sleeping at all', recurring: 'A man follows me up the stairs', themes: ['chased'] },
    dream: dream(28, 'On the stairs', 'It’s always the same stairwell. I’m going up with my shopping and I hear a man behind me, one floor down, not running, just coming. My keys won’t go in the lock. The light goes out, that light on a timer, and I hear him on my landing. Then I wake up.', { mood: 'scary', recurring: true }),
    earlier: [
      dream(20, 'Stairs again', 'The man on the stairs again. I dropped the shopping this time and he still came.', { mood: 'scary', tags: ['stairs'] }),
      dream(9, 'Somebody behind me', 'Somebody was following me home and I couldn’t get the key into the door.', { mood: 'scary', tags: ['key'] }),
    ],
    answer: 'No, nothing like that ever happened. It started when I moved in here.',
    schools: 2,
  },
]

const keep = process.argv.includes('--keep')
const only = process.argv.slice(2).filter(a => a !== '--keep')
const have = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : []
const done = await Promise.all(EXAMPLES.map(async ({ schools, answer, ...run }) => {
  if (only.length && !only.includes(run.id)) return have.find(r => r.id === run.id)
  Object.assign(run, { readings: {} })
  run.open = (keep && have.find(r => r.id === run.id)?.open) || await openDream(run, post)
  console.log(`${run.id}: ${run.open.reply}`)
  run.answer = answer
  run.analysis = await analyse(run, post)
  console.log(`${run.id}: ${run.analysis.analysis?.gist}`)
  await Promise.all(firstSchools(run, schools).map(async id => {
    run.readings[id] = await readThrough(run, id, post)
    console.log(`${run.id}: ${id}, ${run.readings[id].claims.length} guesses`)
  }))
  return run
}))
writeFileSync(FILE, `${JSON.stringify(done.filter(Boolean), null, 1)}\n`)
