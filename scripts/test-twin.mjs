// node scripts/test-twin.mjs: a dream twin is never somebody you blocked
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const kept = new Map()
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) }
// The app's own invented people (src/data/twinPreview.ts), and no Firebase
const { outputFiles } = await build({
  entryPoints: ['src/lib/twin.ts'], bundle: true, format: 'esm', write: false,
  define: { 'import.meta.env.VITE_TWIN_PREVIEW': '"1"' },
  plugins: [{ name: 'no-firebase', setup(b) {
    b.onResolve({ filter: /^firebase\/|\/firebase$|\/firestore$/ }, a => ({ path: a.path, namespace: 'none' }))
    b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'module.exports = {}', loader: 'js' }))
  } }],
})
const { findTwin, keptTwin } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'))
const mine = ['water', 'house', 'flying', 'forest']
const seen = new Set()
for (let i = 0; i < 200; i++) seen.add((await findTwin('me', mine, new Set()))?.uid)
assert.deepEqual([...seen].sort(), ['preview-1', 'preview-2', 'preview-3'], 'everybody comes up in the end')
for (let i = 0; i < 200; i++) assert.notEqual((await findTwin('me', mine, new Set(['preview-1'])))?.uid, 'preview-1', 'somebody blocked came up')
const last = keptTwin('me').twin.uid
assert.equal(await findTwin('me', mine, new Set(['preview-1', 'preview-2', 'preview-3', last])), null, 'nobody is left')
console.log('Dream twin: all right')
