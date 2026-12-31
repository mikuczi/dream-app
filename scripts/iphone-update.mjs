// New versions of the iPhone app without TestFlight or the App Store. How it works: docs/iphone-updates.md.
//
//   npm run iphone:native              remember what the phone's side of this build looks like (once for every upload to Apple)
//   npm run iphone:update              build, check and sign an update here; nobody gets it yet
//   npm run iphone:update -- publish   the same, and everybody gets it the next time they open the app
//   npm run iphone:update -- withdraw  take the newest one back: phones return to the one before it
//
// The signing key is only on Miki's Mac (~/.config/speakwithdreams/iphone-updates-key.pem), never in the repository.
import { execFile, execFileSync } from 'node:child_process'
import { createHash, createPublicKey, sign, verify } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const KEY = process.env.IPHONE_UPDATES_KEY || join(homedir(), '.config/speakwithdreams/iphone-updates-key.pem')
const SITE = 'updates/site', BUILD = 'updates/build', PROJECT = 'speakwithdreams-updates'
const ADDRESS = `https://${PROJECT}.vercel.app`
const KEEP = 3 // versions that stay on the server
// Build 6 still asks whether an AI may read your dreams. Taking that question away goes through Apple, so updates start at 7.
const FIRST_BUILD = 7
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
const stop = why => { console.error(`\n${why}\n`); process.exit(1) }
const command = process.argv[2] ?? 'make'

/** Everything the phone's side is made of. If this changes, an update could ask for something the phone doesn't have. */
function nativePrint() {
  const sum = createHash('sha256')
  const packages = Object.keys(json('package.json').dependencies).filter(name => existsSync(`node_modules/${name}/package.json`) && (json(`node_modules/${name}/package.json`).capacitor || name === '@capacitor/ios')).sort()
  for (const name of packages) sum.update(`${name}@${json(`node_modules/${name}/package.json`).version}\n`)
  const app = 'ios/App/App'
  const files = ['capacitor.config.ts', 'updates/public-key.pem',
    ...readdirSync('patches').sort().map(f => `patches/${f}`),
    ...readdirSync(app).filter(f => /\.(swift|entitlements)$|^Info\.plist$/.test(f)).sort().map(f => `${app}/${f}`)]
  for (const file of files) sum.update(`${file}\n`).update(readFileSync(file))
  return sum.digest('hex').slice(0, 16)
}

function checkedKey() {
  if (!existsSync(KEY)) stop(`The signing key isn't on this computer: ${KEY}`)
  const key = readFileSync(KEY)
  const pem = k => createPublicKey(k).export({ type: 'spki', format: 'pem' })
  if (pem(key) !== pem(readFileSync('updates/public-key.pem'))) stop('This key doesn\'t belong to updates/public-key.pem, so phones would refuse the update.')
  return key
}

if (command === 'native') {
  const build = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8').match(/CURRENT_PROJECT_VERSION = (\d+)/)?.[1]
  const known = json('updates/native.json'), print = nativePrint()
  if (known[build] && known[build] !== print) console.warn(`Build ${build} was remembered with another phone side. Right only if that one never went to Apple.`)
  save('updates/native.json', { ...known, [build]: print })
  console.log(`Build ${build}: ${print}`)
} else if (command === 'make' || command === 'publish') {
  const made = await make()
  if (command === 'publish') await publish(made)
  else console.log(`\nReady in ${SITE}, not published.`)
} else if (command === 'withdraw') {
  await withdraw()
} else stop(`I don't know "${command}". See the top of scripts/iphone-update.mjs.`)

async function make() {
  const key = checkedKey(), print = nativePrint()
  const builds = Object.entries(json('updates/native.json')).filter(([build, p]) => p === print && Number(build) >= FIRST_BUILD).map(([build]) => build)
  if (!builds.length) stop('The phone\'s side changed (a plugin, a permission, Swift code or its settings). This needs a new build through TestFlight:\nraise CURRENT_PROJECT_VERSION, npm run build:ios, npm run iphone:native, then archive and upload.')
  if (!existsSync('.env.local')) stop('.env.local is missing: this version would have no accounts and show no dreams.')
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', 'public', 'index.html', 'package.json'], { encoding: 'utf8' }).trim()
  if (dirty && command === 'publish') stop(`Save these changes in git first, so it is always clear what people have:\n${dirty}`)

  const now = new Date(), two = n => String(n).padStart(2, '0')
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
  const build = Math.floor(now / 1000)
  const id = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}-${commit}`
  const name = `1.0 update ${now.getDate()} ${now.toLocaleString('en-GB', { month: 'short' })} ${two(now.getHours())}.${two(now.getMinutes())}`

  console.log(`Building ${id} for build ${builds.join(', ')} ...`)
  const fail = what => err => stop(`${what}:\n${(err.stdout || '') + (err.stderr || err.message)}`)
  await Promise.all([
    run('npx', ['tsc'], { maxBuffer: 1e8 }).catch(fail('The code has mistakes')),
    run('npm', ['test', '--silent'], { maxBuffer: 1e8 }).catch(fail('A test failed')),
    run('npx', ['vite', 'build', '--mode', 'ios', '--outDir', BUILD, '--emptyOutDir'], { maxBuffer: 1e8, env: { ...process.env, IPHONE_UPDATE: name, IPHONE_BUILT_AT: String(build) } }).catch(fail('Building failed')),
  ])

  // The mistakes that once made builds without dreams, or with the wrong server
  const code = readdirSync(`${BUILD}/assets`).filter(f => f.endsWith('.js')).map(f => readFileSync(`${BUILD}/assets/${f}`, 'utf8')).join('\n')
  for (const [what, needed] of [['the accounts', 'dream-app-42fba'], ['the server', 'speakwithdreams-api.vercel.app'], ['the update address', process.env.VITE_UPDATES_URL || ADDRESS], ['its own date', String(build)]]) {
    if (!code.includes(needed) && !process.env.IPHONE_TEST) stop(`This version is missing ${what} (${needed}). Look at .env.ios and .env.local.`)
  }

  mkdirSync(`${SITE}/bundles`, { recursive: true })
  const zip = `${process.cwd()}/${SITE}/bundles/${id}.zip`
  execFileSync('zip', ['-q', '-r', '-X', '-9', zip, '.', '-x', '.DS_Store'], { cwd: BUILD })
  const bytes = readFileSync(zip)
  const signature = sign('sha256', bytes, key).toString('base64')
  if (!verify('sha256', bytes, readFileSync('updates/public-key.pem'), Buffer.from(signature, 'base64'))) stop('The signature is wrong.')
  const made = { id, build, builds, signature, name, commit, at: now.toISOString(), megabytes: Math.round(bytes.length / 1e4) / 100 }
  writeSite([made, ...json('updates/history.json')])
  rmSync(BUILD, { recursive: true, force: true })
  console.log(`${id}: ${made.megabytes} MB, signed`)
  return made
}

/** latest.json: the newest version that wasn't withdrawn, and which ones were */
function writeSite(history) {
  const good = history.filter(v => !v.withdrawn)
  const { id = null, build = 0, builds = [], signature = '' } = good[0] ?? {}
  mkdirSync(`${SITE}/bundles`, { recursive: true })
  save(`${SITE}/latest.json`, { id, build, builds, signature, bad: history.filter(v => v.withdrawn).map(v => v.id).slice(0, 50) })
  cpSync('updates/vercel.json', `${SITE}/vercel.json`)
  const keep = new Set(good.slice(0, KEEP).map(v => `${v.id}.zip`))
  for (const file of readdirSync(`${SITE}/bundles`)) if (!keep.has(file)) rmSync(`${SITE}/bundles/${file}`)
  return [...keep]
}

/** Puts updates/site on the internet and then asks for it like a phone would */
async function send(history) {
  const needed = writeSite(history)
  for (const file of needed) { // made on another computer, or tidied up here
    if (existsSync(`${SITE}/bundles/${file}`)) continue
    const old = await fetch(`${ADDRESS}/bundles/${file}`)
    if (!old.ok) stop(`${file} is neither here nor on the server.`)
    writeFileSync(`${SITE}/bundles/${file}`, Buffer.from(await old.arrayBuffer()))
  }
  if (!existsSync(`${SITE}/.vercel/project.json`)) await run('vercel', ['link', '--yes', '--project', PROJECT], { cwd: SITE })
  if (json(`${SITE}/.vercel/project.json`).projectName !== PROJECT) stop(`${SITE} belongs to another Vercel project.`)
  // Started inside the folder: with --cwd Vercel took the web app's vercel.json from here and tried to build the web app
  await run('vercel', ['deploy', '--prod', '--yes'], { cwd: SITE, maxBuffer: 1e8 }).catch(err => stop(`Vercel said no:\n${err.stdout}${err.stderr}`))

  const wanted = json(`${SITE}/latest.json`)
  for (let i = 0; i < 10; i++) {
    const live = await fetch(`${ADDRESS}/latest.json?${Date.now()}`).then(r => r.json()).catch(() => null)
    if (live && live.id === wanted.id && live.bad.length === wanted.bad.length) {
      if (!live.id) return live
      const bytes = Buffer.from(await (await fetch(`${ADDRESS}/bundles/${live.id}.zip`)).arrayBuffer())
      if (verify('sha256', bytes, readFileSync('updates/public-key.pem'), Buffer.from(live.signature, 'base64'))) return live
    }
    await new Promise(r => setTimeout(r, 2000))
  }
  stop('It was sent, but the address doesn\'t show it yet. Look at it before telling anybody.')
}

async function publish(made) {
  const history = [made, ...json('updates/history.json')]
  await send(history)
  save('updates/history.json', history.slice(0, 50))
  console.log(`\nLive: ${made.name}. iPhones with build ${made.builds.join(', ')} get it the next time the app opens.\nSave updates/history.json in git. To take it back: npm run iphone:update -- withdraw`)
}

async function withdraw() {
  const history = json('updates/history.json')
  const newest = history.find(v => !v.withdrawn)
  if (!newest) stop('There is no update to take back.')
  newest.withdrawn = new Date().toISOString()
  const live = await send(history)
  save('updates/history.json', history)
  console.log(`\nTaken back: ${newest.name}. Phones go back to ${live.id ?? 'the version inside the app'}.\nSave updates/history.json in git.`)
}
