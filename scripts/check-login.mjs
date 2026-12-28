// Asks Google whether it accepts the login page of a site. Signs nobody in.
//   node scripts/check-login.mjs [host ...]
// Run it before adding a host to SAME_SITE_AUTH_HOSTS in src/lib/firebase.ts.
import { readFileSync } from 'node:fs'

const hosts = process.argv.slice(2)
if (!hosts.length) hosts.push('app.speakwithdreams.com', 'speakwithdreams.vercel.app')
const key = readFileSync(new URL('../.env.local', import.meta.url), 'utf8').match(/^VITE_FB_API_KEY=["']?([\w-]+)/m)?.[1]
if (!key) throw new Error('VITE_FB_API_KEY is missing in .env.local')

let refused = 0
for (const host of hosts) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: `https://${host}/` },
    body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${host}/__/auth/handler` }),
  })
  const { authUri, error } = await res.json()
  if (!authUri) { refused++; console.log(`✗ ${host}: Firebase says ${error?.message ?? res.status}`); continue }
  const page = await fetch(authUri, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36' } })
  const problem = (page.url + await page.text()).match(/redirect_uri_mismatch|invalid_client|deleted_client|disabled_client|access_denied/)?.[0]
  if (problem || page.url.includes('/oauth/error')) refused++
  console.log(problem || page.url.includes('/oauth/error')
    ? `✗ ${host}: Google refuses the login (${problem ?? 'error page'}). Add https://${host}/__/auth/handler to the redirect URIs.`
    : `✓ ${host}: Google opens its sign-in page`)
}
process.exit(refused ? 1 : 0)
