import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** The reading server's address, always with https:// (Vercel's setting was saved without it) and no trailing slash. */
function serverAddress(raw: string | undefined): string {
  const url = (raw ?? '').trim().replace(/\/+$/, '')
  if (!url) return ''
  return /^https?:\/\//.test(url) ? url : `https://${url}`
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  return {
    plugins: [react()],
    define: { 'import.meta.env.VITE_BACKEND_URL': JSON.stringify(serverAddress(env.VITE_BACKEND_URL)) },
    // Listen on IPv4 and IPv6 so http://127.0.0.1 also answers; src/main.tsx then moves it to
    // localhost, the only local name Firebase Auth allows for Google sign-in.
    server: { host: true },
  }
})
