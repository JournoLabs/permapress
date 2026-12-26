/**
 * A stored date as `YYYY-MM-DD`, the shape of `Post.datePublished` and of `<input type="date">`;
 * undefined when it isn't a date. A value that starts with an ISO day keeps that day, whatever its
 * time or offset: `2025-06-03T23:30:00-04:00` is the page's own `2025-06-03`. Anything else
 * `Date.parse` reads becomes its UTC day.
 */
export function storedDay(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  const day = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0]
  if (day) {
    // Engines disagree on days a month doesn't have: V8 rolls 2025-02-30 into March.
    const ms = Date.parse(day)
    return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(day) ? day : undefined
  }
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString().slice(0, 10)
}
