import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

// Nobody is asked now (Miki, 31 Dec 2026), but the question can be switched back on in src/lib/aiPermission.ts if Apple
// wants it. That only works while every function that calls one of these addresses goes through it.
const AI_PATHS = ['}/analyze`', '}/dream-image`', '}/astro-reading`', '}/intro-split`', "'/oracle'", "'/dream-chat'", "'/dream-title'"]

test('nobody is asked whether an AI may read their dreams', () => {
  assert.match(readFileSync('src/lib/aiPermission.ts', 'utf8'), /export const ASKS_ABOUT_AI: boolean = false\n/)
})

test('every call to an AI goes through the switch', () => {
  const files = readdirSync('src/lib').filter(f => f.endsWith('.ts')).map(f => ({ f, text: readFileSync(`src/lib/${f}`, 'utf8') }))
  const callers = files.filter(({ text }) => AI_PATHS.some(p => text.includes(p)))
  assert.deepEqual(callers.map(c => c.f).sort(), ['analyze.ts', 'astroReading.ts', 'introSplit.ts', 'talk.ts'])
  for (const { f, text } of callers) {
    for (const at of text.matchAll(/method: 'POST'/g)) {
      const start = text.lastIndexOf('async function', at.index)
      const body = text.slice(start, at.index)
      const asks = body.search(/await askFirst\(\)|await mayUseAI\(/)
      assert.ok(asks > 0 && asks < body.indexOf('fetch('), `${f}: a call without asking first: ${body.slice(0, 60)}`)
    }
  }
})

// A new address on the server that uses an AI has to be added above, or the switch would miss it
test('the list above has every AI address the server has', () => {
  const server = readFileSync('backend/server.js', 'utf8')
  const ai = [...server.matchAll(/app\.post\('(\/[\w-]+)'[^\n]*(?:ANTHROPIC_API_KEY|imageHandler)/g)].map(m => m[1])
  assert.ok(ai.length >= 6)
  for (const path of ai) assert.ok(AI_PATHS.some(p => p.includes(path)), `${path} is missing in AI_PATHS`)
})
