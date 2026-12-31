import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** The reading server's address, always with https:// (Vercel's setting was saved without it) and no trailing slash. */
function serverAddress(raw: string | undefined): string {
  const url = (raw ?? '').trim().replace(/\/+$/, '')
  if (!url) return ''
  return /^https?:\/\//.test(url) ? url : `https://${url}`
}

/** Shown in the admin dashboard: the day of the build on the web, the App Store's "1.0 (1)" on the iPhone. */
function appVersion(mode: string): string {
  if (process.env.IPHONE_UPDATE) return process.env.IPHONE_UPDATE // scripts/iphone-update.mjs: "1.0 update 31 Dec 17.12"
  const xcode = 'ios/App/App.xcodeproj/project.pbxproj'
  if (mode === 'ios' && existsSync(xcode)) {
    const read = (name: string) => readFileSync(xcode, 'utf8').match(new RegExp(`${name} = "?([\\w.]+)`))?.[1]
    const [version, build] = [read('MARKETING_VERSION'), read('CURRENT_PROJECT_VERSION')]
    if (version && build) return `${version} (${build})`
  }
  return new Date().toISOString().slice(0, 10)
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_BACKEND_URL': JSON.stringify(serverAddress(env.VITE_BACKEND_URL)),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion(mode)),
      // The iPhone app only takes an update that is newer than itself. Not on the web, where it would change every file name.
      'import.meta.env.VITE_BUILT_AT': JSON.stringify(mode === 'ios' ? process.env.IPHONE_BUILT_AT ?? String(Math.floor(Date.now() / 1000)) : ''),
    },
    build: {
      rollupOptions: {
        output: {
          // Kept apart from our own code: they rarely change, so after an update people only fetch what is new
          manualChunks: id =>
            /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react'
            // Not the part for notifications: src/lib/firebase.ts fetches that one only when it is needed
            : /node_modules\/(@firebase|firebase|idb)\/(?!messaging|installations)/.test(id) ? 'firebase'
            : undefined,
        },
      },
    },
    // Listen on IPv4 and IPv6 so http://127.0.0.1 also answers; src/main.tsx then moves it to
    // localhost, the only local name Firebase Auth allows for Google sign-in.
    server: { host: true },
  }
})
