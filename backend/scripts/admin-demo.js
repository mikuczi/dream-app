#!/usr/bin/env node
/**
 * Runs the admin API on invented data, with no Firebase: http://localhost:3011/admin/api
 *
 *   cd backend && node scripts/admin-demo.js [port]
 *
 * Sign in with "Authorization: Bearer demo-admin" (or demo-moderator, or demo-member, which is
 * refused). The admin site's `npm run demo` doesn't need this: it runs the same thing inside Vite.
 */
import express from 'express'
import { createDemoApp, DEMO_TOKENS } from '../admin/demo.js'

const port = Number(process.argv[2] ?? process.env.PORT ?? 3011)
const demo = await createDemoApp()
const app = express()
app.use((req, res, next) => {
  // Local only: any localhost page may call it.
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.origin ?? '')) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
    res.setHeader('Vary', 'Origin')
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(demo)
app.listen(port, '127.0.0.1', () => {
  console.log(`[admin demo] http://localhost:${port}/admin/api  (tokens: ${Object.values(DEMO_TOKENS).join(', ')})`)
})
