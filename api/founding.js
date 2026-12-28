// GET /api/founding: how many of the 100 founding places are left, counted from real Stripe payments.
import { countFounding, summary } from './_lib/founding.js'

const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }

export async function GET() {
  try {
    return Response.json(await countFounding(), { headers })
  } catch (err) {
    console.error('[founding] count failed:', err)
    return Response.json({ ...summary(0, false), error: 'count failed' }, { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } })
  }
}
