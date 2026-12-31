import { test } from 'node:test'
import assert from 'node:assert/strict'
import { themesIn } from '../src/data/themes.ts'
import { buildDreamMap, linksOf, sharedWith, markName, markLabel, marksOf, MAP_MAX } from '../src/lib/dreamMap.ts'
import type { Dream } from '../src/types/dream.ts'

let made = 0
function dream(said: string, tags: string[] = [], more: Partial<Dream> = {}): Dream {
  made++
  return {
    id: `d${made}`, createdAt: new Date(Date.UTC(2026, 11, 28) - made * 864e5).toISOString(), title: said.slice(0, 20), transcript: said,
    lucid: false, clarity: 3, recurring: false, tags, sleepQuality: 3, visibility: 'private', inStory: false, inFeed: false, ...more,
  }
}
const link = (map: ReturnType<typeof buildDreamMap>, a: Dream, b: Dream) => {
  const ia = map.nodes.findIndex(n => n.id === a.id), ib = map.nodes.findIndex(n => n.id === b.id)
  return map.links.find(l => (l.a === ia && l.b === ib) || (l.a === ib && l.b === ia))
}

test('every line has a name: the theme two dreams share', () => {
  const a = dream('Something was chasing me through the yard.')
  const b = dream('I was running away from a man with a torch.')
  const map = buildDreamMap([a, b])
  assert.equal(map.links.length, 1)
  assert.equal(markName(map.links[0].mark), 'being chased')
  assert.equal(markLabel(map.links[0].mark), 'Being chased')
})

test('a symbol of their own names the line too', () => {
  const a = dream('It stood at the gate and looked at me.', ['bear'])
  const b = dream('It was asleep on the sofa.', ['Bear'])
  const map = buildDreamMap([a, b])
  assert.equal(markName(link(map, a, b)!.mark), 'bear')
})

test('the rarest thing two dreams share is the name, because it says the most', () => {
  const a = dream('I swam in the lake.', ['bear'])
  const b = dream('The river was rising.', ['bear'])
  const c = dream('The sea came into the kitchen.')
  const d = dream('We sat by the ocean.')
  const map = buildDreamMap([a, b, c, d])
  assert.equal(markName(link(map, a, b)!.mark), 'bear')
  assert.deepEqual(link(map, a, b)!.shared.map(markName), ['bear', 'water'])
  assert.equal(markName(link(map, a, c)!.mark), 'water')
  assert.equal(markName(link(map, c, d)!.mark), 'water')
})

test('a tag that only repeats a theme is not counted twice', () => {
  const a = dream('I was under water.', ['water', 'Water', 'lamp'])
  assert.deepEqual(marksOf(a).map(m => m.key), ['theme:water', 'symbol:lamp'])
  const b = dream('Nothing much.', ['Ocean'])
  assert.deepEqual(marksOf(b).map(m => m.key).sort(), ['symbol:ocean', 'theme:water'])
})

test('a feeling alone links nothing: a line needs a symbol or a theme', () => {
  const a = dream('A long table.', [], { mood: 'scary' })
  const b = dream('A red coat.', [], { mood: 'scary' })
  const map = buildDreamMap([a, b])
  assert.equal(map.links.length, 0)
  assert.equal(map.scattered, true)
  assert.ok(map.nodes.every(n => n.group === -1))
})

test('dreams gather around what comes back most, and loose ones stand outside', () => {
  const water = [dream('I swam in a lake.'), dream('The river rose.'), dream('The sea was warm.'), dream('We sat by the ocean.')]
  const chased = [dream('A dog was chasing me.'), dream('I was running away again.')]
  const alone = dream('A long table with nobody at it.')
  const map = buildDreamMap([...water, ...chased, alone])
  assert.equal(map.groups.length, 2)
  assert.equal(markLabel(map.groups[0].mark), 'Water')
  assert.equal(map.groups[0].members.length, 4)
  assert.equal(markLabel(map.groups[1].mark), 'Being chased')
  assert.deepEqual(map.lead && [markLabel(map.lead.mark), map.lead.n], ['Water', 4])
  const star = map.nodes.find(n => n.id === alone.id)!
  assert.equal(star.group, -1)
  assert.equal(star.degree, 0)
  // The star is further out than every door
  const far = Math.max(...map.nodes.filter(n => n.group >= 0).map(n => Math.hypot(n.x, n.y)))
  assert.ok(Math.hypot(star.x, star.y) > far)
})

test('a dream is bigger when its theme returns more often', () => {
  const water = [dream('I swam in a lake.'), dream('The river rose.'), dream('The sea was warm.'), dream('We sat by the ocean.'), dream('Waves in the hall.')]
  const teeth = [dream('My teeth fell into my hand.'), dream('A tooth came loose.')]
  const map = buildDreamMap([...water, ...teeth])
  const size = (d: Dream) => map.nodes.find(n => n.id === d.id)!.size
  assert.ok(size(water[0]) > size(teeth[0]))
  assert.ok(map.nodes.every(n => n.size >= 0 && n.size <= 1))
})

test('a dream that would be alone in its group joins the dream it is linked to', () => {
  const a = dream('I swam in a lake.', ['bear'])
  const b = dream('It was just standing there.', ['bear'])
  const c = dream('The river rose.'), d = dream('The sea was warm.')
  const map = buildDreamMap([a, b, c, d])
  const group = (x: Dream) => map.nodes.find(n => n.id === x.id)!.group
  assert.equal(group(b), group(a))
  assert.equal(markName(link(map, a, b)!.mark), 'bear')
})

test('what a dream shares with its links, for the card', () => {
  const a = dream('I swam in a lake.', ['bear'])
  const b = dream('It was just standing there.', ['bear'])
  const c = dream('The river rose.'), d = dream('The sea was warm.')
  const map = buildDreamMap([a, b, c, d])
  const i = map.nodes.findIndex(n => n.id === a.id)
  assert.equal(linksOf(map, i).length, 3)
  assert.deepEqual(sharedWith(map, i).map(s => [markName(s.mark), s.n]), [['water', 2], ['bear', 1]])
})

test('private dreams are on their own map like any other', () => {
  const a = dream('I swam in a lake.', [], { visibility: 'private' })
  const b = dream('The river rose.', [], { visibility: 'public' })
  const map = buildDreamMap([a, b])
  assert.equal(map.nodes.length, 2)
  assert.equal(map.links.length, 1)
})

test('none, one and three dreams still make a map', () => {
  const none = buildDreamMap([])
  assert.deepEqual([none.nodes.length, none.links.length, none.groups.length, none.lead], [0, 0, 0, null])
  const one = buildDreamMap([dream('I swam in a lake.')])
  assert.equal(one.nodes.length, 1)
  assert.equal(one.scattered, true)
  const three = buildDreamMap([dream('I swam in a lake.'), dream('The river rose.'), dream('A long table.')])
  assert.equal(three.groups.length, 1)
  assert.equal(three.nodes.filter(n => n.group === -1).length, 1)
  for (const m of [none, one, three]) assert.ok([m.bounds.x0, m.bounds.y0, m.bounds.x1, m.bounds.y1].every(Number.isFinite))
})

test('many dreams: no door stands on another, the map is the same every time, and it stays readable', () => {
  const words = ['I swam in a lake.', 'A dog was chasing me.', 'My teeth fell out.', 'I was flying over roofs.', 'I got lost in a maze.', 'The house had a new room.', 'A long table.', 'A red coat.']
  const tags = [['bear'], ['stairs'], [], ['key'], ['bear', 'key'], [], [], ['lamp']]
  const many = Array.from({ length: 70 }, (_, i) => dream(`${words[i % words.length]} Number ${i}.`, tags[i % tags.length]))
  const map = buildDreamMap(many)
  assert.equal(map.nodes.length, 70)
  assert.ok(map.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)))
  const doors = map.nodes.filter(n => n.group >= 0)
  for (let i = 0; i < doors.length; i++) for (let j = i + 1; j < doors.length; j++) {
    const dx = Math.abs(doors[i].x - doors[j].x), dy = Math.abs(doors[i].y - doors[j].y)
    assert.ok(dx >= 96 || dy >= 120, `${doors[i].id} stands on ${doors[j].id} (${dx.toFixed(0)}, ${dy.toFixed(0)})`)
  }
  // Each dream keeps at most three lines of its own on the quiet map; a line can also be kept by its other end
  const shown = map.links.filter(l => !l.quiet)
  assert.ok(shown.length <= map.nodes.length * 3)
  assert.ok(map.links.length > shown.length)
  const again = buildDreamMap(many)
  assert.deepEqual(again.nodes.map(n => [n.id, n.x, n.y]), map.nodes.map(n => [n.id, n.x, n.y]))
})

test('the map shows the newest dreams and leaves out the ones still being written down', () => {
  const lots = Array.from({ length: MAP_MAX + 20 }, (_, i) => dream(`Dream ${i} by the sea.`))
  assert.equal(buildDreamMap(lots).nodes.length, MAP_MAX)
  const map = buildDreamMap([dream('I swam in a lake.'), dream('The river rose.', [], { status: 'transcribing' })])
  assert.equal(map.nodes.length, 1)
})

test('things that float away are not a dream about flying', () => {
  const ids = (said: string) => themesIn(said).map(f => f.theme.id)
  assert.ok(!ids('The plates didn’t break, they just floated away.').includes('flying'))
  assert.ok(!ids('Talerze unosiły się na wodzie.').includes('flying'))
  assert.ok(ids('I floated up to the ceiling.').includes('flying'))
  assert.ok(ids('Unosiłam się nad domem.').includes('flying'))
})
