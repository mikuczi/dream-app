// The website: the sales page at / and the app at /app. Runs after `vite build`.
// The iPhone app uses the plain build, where dist/index.html is the app itself.
import { cpSync, renameSync } from 'node:fs'

renameSync('dist/index.html', 'dist/app.html')
cpSync('site', 'dist/site', { recursive: true, filter: f => !f.endsWith('.DS_Store') })
renameSync('dist/site/index.html', 'dist/index.html')
await import('./learn/build.mjs') // Learn, Academy, free reading, course, sitemap
