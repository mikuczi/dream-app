// The website and the app in one build. Runs after `vite build`. vercel.json decides which one is at /:
// app.html on app.speakwithdreams.com, home.html everywhere else (where the app is at /app).
// There must be no dist/index.html, because Vercel would serve it at / before looking at vercel.json.
// The iPhone app uses the plain build, where dist/index.html is the app itself.
import { cpSync, renameSync } from 'node:fs'

renameSync('dist/index.html', 'dist/app.html')
cpSync('site', 'dist/site', { recursive: true, filter: f => !f.endsWith('.DS_Store') })
renameSync('dist/site/index.html', 'dist/index.html')
await import('./learn/build.mjs') // Learn, Academy, free reading, course, sitemap
renameSync('dist/index.html', 'dist/home.html')
