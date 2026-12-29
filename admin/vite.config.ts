import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const here = fileURLToPath(new URL('.', import.meta.url))

// `npm run demo`: the real admin API (backend/adminRoutes.js) on invented data, served by this
// dev server, with no Firebase. See backend/admin/demo.js.
function demoApi(): Plugin {
  return {
    name: 'dream-admin-demo-api',
    apply: 'serve',
    async configureServer(server) {
      const { createDemoApp } = await import(pathToFileURL(resolve(here, '../backend/admin/demo.js')).href)
      const app = await createDemoApp()
      server.middlewares.use((req, res, next) => (req.url?.startsWith('/admin/api/') || req.url === '/errors' ? app(req, res, next) : next()))
    },
  }
}

export default defineConfig(({ mode }) => {
  // The same Firebase web config as the app: VITE_* values from the app's env files (one folder
  // up) are used unless this folder's own .env files set them.
  const own = loadEnv(mode, here, 'VITE_')
  const app = loadEnv(mode, resolve(here, '..'), 'VITE_')
  for (const [key, value] of Object.entries(app)) {
    if (!(key in own) && process.env[key] === undefined) process.env[key] = value
  }
  return {
    plugins: [react(), ...(mode === 'demo' ? [demoApi()] : [])],
    server: { port: 5174 },
    preview: { port: 4174 },
    // One bundle of about 170 kB gzipped, most of it Firebase Auth: fine for a staff-only site.
    build: { chunkSizeWarningLimit: 700 },
  }
})
