/**
 * Fixed-window IP rate limit for the beta signup endpoints.
 *
 * Durable edge limiting still belongs in the Vercel Firewall (see apps/reader/README.md);
 * this catches bursts within a warm serverless instance.
 */

const WINDOW_MS = 60 * 60 * 1000

/** Successful-or-not POSTs to /api/beta-signup per IP per hour. */
export const SIGNUP_LIMIT = 5

/** Challenge token fetches per IP per hour (page refreshes). */
export const CHALLENGE_LIMIT = 30

type Bucket = { windowStart: number; count: number }

const buckets = new Map<string, Bucket>()

function prune(now: number) {
  if (buckets.size < 500) return
  for (const [key, bucket] of buckets) {
    if (now - bucket.windowStart >= WINDOW_MS) buckets.delete(key)
  }
}

/**
 * @returns true when this key should be rejected with 429.
 */
export function consumeRateLimit(
  key: string,
  limit: number,
  now = Date.now(),
): boolean {
  prune(now)
  const bucketKey = key || 'unknown'
  const existing = buckets.get(bucketKey)
  if (!existing || now - existing.windowStart >= WINDOW_MS) {
    buckets.set(bucketKey, { windowStart: now, count: 1 })
    return false
  }
  existing.count += 1
  return existing.count > limit
}
