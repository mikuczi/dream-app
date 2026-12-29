// Checks a Firebase sign-in token without the Admin SDK: Google's public keys, RS256, our project.
import { createVerify } from 'node:crypto'

const CERTS = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
const PROJECT = process.env.FIREBASE_PROJECT_ID || 'dream-app-42fba'
let cache = { at: 0, certs: null }

const part = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'))

export async function verifyIdToken(token, { fetchImpl = fetch, now = Date.now(), project = PROJECT } = {}) {
  const [h, p, s] = String(token || '').split('.')
  if (!h || !p || !s) throw new Error('bad token')
  const head = part(h)
  const claims = part(p)
  if (head.alg !== 'RS256') throw new Error('bad alg')
  if (!cache.certs || now - cache.at > 3600e3) cache = { at: now, certs: await (await fetchImpl(CERTS)).json() }
  const cert = cache.certs[head.kid]
  if (!cert) throw new Error('unknown key')
  const ok = createVerify('RSA-SHA256').update(`${h}.${p}`).verify(cert, Buffer.from(s, 'base64url'))
  if (!ok) throw new Error('bad signature')
  const t = now / 1000
  if (claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}`) throw new Error('wrong project')
  if (!(claims.exp > t) || !(claims.iat <= t + 60) || !claims.sub) throw new Error('expired')
  return claims
}
