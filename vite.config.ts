import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Listen on IPv4 and IPv6 so http://127.0.0.1 also answers; src/main.tsx then moves it to
  // localhost, the only local name Firebase Auth allows for Google sign-in.
  server: { host: true },
})
