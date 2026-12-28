import { explorerAttestationUrl } from './chain'

export function sealTimeMs(timeCreated: number): number {
  // Unix seconds stay below ~1e10 for centuries; ms for post-1973 dates are ≥ 1e11.
  return timeCreated < 1e11 ? timeCreated * 1000 : timeCreated
}

// Built once: a directory page prints a date on every row, and building a formatter costs far more
// than using it. Every one prints the UTC day, whatever zone renders it.
const longDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
const longDateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
})

/** "12 Mar 2026" from milliseconds, for a time known not to be in seconds. */
export function formatShortDateMs(ms: number): string {
  return shortDate.format(new Date(ms))
}

/**
 * Format unix seconds (or ms) for display. Every date prints its UTC day, as the archive's byline
 * does (0174), so the host, Preview and the archive agree whatever zone renders them.
 */
export function formatSealDate(timeCreated: number): string {
  return longDate.format(new Date(sealTimeMs(timeCreated)))
}

/** Fact-line date — study 09 / 12: "12 Mar 2026". */
export function formatSealDateShort(timeCreated: number): string {
  return formatShortDateMs(sealTimeMs(timeCreated))
}

export function formatSealDateTime(timeCreated: number): string {
  return longDateTime.format(new Date(sealTimeMs(timeCreated)))
}

export function shortenHex(value: string, head = 6, tail = 4): string {
  const v = value.trim()
  if (v.length <= head + tail + 1) return v
  return `${v.slice(0, head)}…${v.slice(-tail)}`
}

/** Null when the host's chain has no public attestation explorer. */
export function easAttestationUrl(uid: string): string | null {
  return explorerAttestationUrl(uid)
}
