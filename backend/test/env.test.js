/** Keys as people paste them, and a server that stays up when one of them is wrong. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { spawn } from 'node:child_process'
import { readKeys } from '../env.js'

const file = { project_id: 'dreams-test', client_email: 'server@dreams-test.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n' }

test('line breaks, spaces and quotes around a key are dropped', () => {
  const env = readKeys({ ANTHROPIC_API_KEY: ' key-1\n', HF_API_KEY_ID: '"key-2"', FIREBASE_PROJECT_ID: "'dreams-test'\n" })
  assert.deepEqual(env, { ANTHROPIC_API_KEY: 'key-1', HF_API_KEY_ID: 'key-2', FIREBASE_PROJECT_ID: 'dreams-test' })
})

test('a key left empty counts as not set, and other settings are left alone', () => {
  assert.deepEqual(readKeys({ OPENAI_API_KEY: '  ', PATH: ' as it was ' }), { PATH: ' as it was ' })
})

test('the whole Firebase file fills in the three values, but never replaces one that is set', () => {
  const env = readKeys({ FIREBASE_SERVICE_ACCOUNT: JSON.stringify(file, null, 2) + '\n', FIREBASE_PROJECT_ID: 'chosen' })
  assert.equal(env.FIREBASE_PROJECT_ID, 'chosen')
  assert.equal(env.FIREBASE_CLIENT_EMAIL, file.client_email)
  assert.equal(env.FIREBASE_PRIVATE_KEY, file.private_key)
})

test('half a file is reported without showing it', t => {
  const said = []
  t.mock.method(console, 'error', (...a) => said.push(a.join(' ')))
  const env = readKeys({ FIREBASE_SERVICE_ACCOUNT: '{"private_key":"top-secret' })
  assert.equal(env.FIREBASE_PRIVATE_KEY, undefined)
  assert.equal(said.length, 1)
  assert.doesNotMatch(said[0], /top-secret/)
})

/** Starts the real server with these keys and asks it how it is. */
async function health(keys, port) {
  const { PATH, HOME } = process.env
  const server = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env: { PATH, HOME, PORT: String(port), ...keys } })
  try {
    for (let i = 0; i < 60; i++) {
      const res = await fetch(`http://127.0.0.1:${port}/health`).catch(() => null)
      if (res) return await res.json()
      await new Promise(r => setTimeout(r, 100))
    }
    throw new Error('the server did not start')
  } finally { server.kill() }
}

test('a wrong Firebase key switches Firebase off, not the server', async () => {
  const h = await health({ ANTHROPIC_API_KEY: 'x', FIREBASE_SERVICE_ACCOUNT: JSON.stringify(file) }, 3911)
  assert.deepEqual(h, { ok: true, readings: false, images: false, transcripts: false, database: false })
})

test('with all keys pasted, every part is on', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
  const h = await health({
    ANTHROPIC_API_KEY: 'x\n', HF_API_KEY_ID: 'x', HF_API_KEY_SECRET: 'x', OPENAI_API_KEY: 'x',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ ...file, private_key: privateKey }),
  }, 3912)
  assert.deepEqual(h, { ok: true, readings: true, images: true, transcripts: true, database: true })
})
