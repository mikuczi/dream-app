import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isAdminClaims, isAdminAccount } from '../src/lib/staff.ts'

test('admin from claims: the same rule as the server (admin flag or role admin)', () => {
  assert.equal(isAdminClaims({ admin: true }), true)
  assert.equal(isAdminClaims({ role: 'admin' }), true)
  assert.equal(isAdminClaims({ role: 'moderator' }), false)
  assert.equal(isAdminClaims({ admin: 'true' }), false)
  assert.equal(isAdminClaims({}), false)
  assert.equal(isAdminClaims(null), false)
})

test('no account or a token that fails is never admin', async () => {
  assert.equal(await isAdminAccount(null), false)
  const broken = { getIdTokenResult: () => Promise.reject(new Error('offline')) } as never
  assert.equal(await isAdminAccount(broken), false)
  const admin = { getIdTokenResult: () => Promise.resolve({ claims: { admin: true } }) } as never
  assert.equal(await isAdminAccount(admin), true)
})
