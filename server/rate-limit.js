import { createHash } from 'node:crypto'
import { getSupabaseAdmin } from './supabase.js'

// Vercel overwrites x-forwarded-for with the real client address, so it is
// only trusted there. Anywhere else a client could forge it.
export function clientAddress(request) {
  const forwarded = request.headers?.['x-forwarded-for']
  if (process.env.VERCEL && forwarded) return String(forwarded).split(',')[0].trim()
  return request.socket?.remoteAddress || 'unknown'
}

const memoryHits = new Map()

function consumeInMemory(bucket, limit, windowMs) {
  const now = Date.now()
  for (const [key, hits] of memoryHits) if (now - hits.at(-1) >= windowMs) memoryHits.delete(key)
  const recent = (memoryHits.get(bucket) || []).filter(time => now - time < windowMs)
  if (recent.length >= limit) return false
  memoryHits.set(bucket, [...recent, now])
  return true
}

// Returns true when the request may proceed. Counters live in Supabase so all
// serverless instances share them. Memory is only a fallback for local work
// without Supabase, or before the rate-limit migration is applied.
export async function consumeRateLimit(name, request, limit, windowMs) {
  const bucket = createHash('sha256').update(`${name}:${clientAddress(request)}`).digest('hex')
  const client = getSupabaseAdmin()
  if (client) {
    const { data, error } = await client.rpc('hit_rate_limit', { p_bucket: bucket, p_limit: limit, p_window_seconds: Math.ceil(windowMs / 1000) })
    if (!error) return data === true
    console.error('Shared rate limit unavailable, using memory', { code: error.code })
  }
  return consumeInMemory(bucket, limit, windowMs)
}
