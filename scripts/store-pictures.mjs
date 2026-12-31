// Makes the App Store pictures (docs/app-store-screenshots): one line of words over a real screen of the app,
// 1320 x 2868. The screens come from the iPhone tests testStorePictures and testStoreRecording:
//
//   xcrun simctl status_bar "iPhone 16 Pro Max" override --time 07:12 --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
//   say -v Samantha -r 165 -o /tmp/dream.aiff "I was standing by the lake behind my old school. The water was warm, and I could see all the way to the bottom."
//   TEST_RUNNER_DREAM_VOICE_FILE=/tmp/dream.aiff xcodebuild test … -only-testing:AppUITests/AppTests/testStorePictures -only-testing:AppUITests/AppTests/testStoreRecording -resultBundlePath /tmp/store.xcresult
//   node scripts/store-pictures.mjs /tmp/store.xcresult
import { execFile } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const PICTURES = [
  ['1-journal', 'store-journal', 'Every lit door is a night you remembered.'],
  ['2-record', 'store-record', 'Say it before it’s gone.'],
  ['3-meanings', 'store-meanings', 'Ask what it might mean.'],
  ['4-patterns', 'store-patterns', 'See what keeps coming back.'],
  ['5-several', 'store-several', 'Old notes? Add them all at once.'],
]
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const root = resolve(import.meta.dirname, '..')
const out = join(root, 'docs/app-store-screenshots')
const result = process.argv[2]
if (!result) { console.error('Which test result? node scripts/store-pictures.mjs path/to/store.xcresult'); process.exit(1) }

const run = promisify(execFile)
const work = mkdtempSync(join(tmpdir(), 'store-pictures-'))
await run('xcrun', ['xcresulttool', 'export', 'attachments', '--path', result, '--output-path', join(work, 'shots')])
const shots = new Map(JSON.parse(readFileSync(join(work, 'shots/manifest.json'), 'utf8'))
  .flatMap(t => t.attachments)
  .map(a => [a.suggestedHumanReadableName.replace(/_\d+_[0-9A-F-]{36}\.png$/, ''), join(work, 'shots', a.exportedFileName)]))

const page = (shot, words) => `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:A;src:url(file://${root}/public/fonts/albert-sans-latin-wght-normal.woff2);font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:1320px;height:2868px;overflow:hidden;background:#07090c;color:#f3ece1;font-family:A}
h1{height:560px;display:flex;align-items:flex-end;padding:0 110px;font-size:128px;font-weight:300;line-height:1.02;letter-spacing:-.035em;text-wrap:balance}
img{display:block;width:1100px;margin:90px auto 0;border-radius:110px;box-shadow:0 0 0 3px rgba(255,255,255,.16)}</style><h1>${words}</h1><img src="file://${shot}">`

mkdirSync(out, { recursive: true })
for (const [name, shot, words] of PICTURES) {
  if (!shots.has(shot)) { console.log(`${name}: no picture “${shot}” in this result, left as it was`); continue }
  const html = join(work, `${name}.html`), png = join(work, `${name}.png`)
  writeFileSync(html, page(shots.get(shot), words))
  await run(CHROME, ['--headless=new', `--user-data-dir=${join(work, 'chrome')}`, '--no-first-run', '--allow-file-access-from-files',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1320,2868', `--screenshot=${png}`, `file://${html}`], { timeout: 60_000 })
  copyFileSync(png, join(out, `${name}.png`))
  console.log(`${name}: made`)
}
