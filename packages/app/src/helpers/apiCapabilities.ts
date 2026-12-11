import { useEffect, useState } from 'react'
import { fetchApiVersion } from '~/helpers/billingApi'
import { getBillingApiBaseUrl } from '~/helpers/permapressApi'

/**
 * What the API says it can serve (0171): `capabilities` from `/api/version`, which is its `/health`
 * under the SPA's proxy (0260). Read once per page load. An API that isn't configured or doesn't
 * answer serves nothing, so a feature that needs it stays hidden (0291).
 */
const NONE: ReadonlySet<string> = new Set()
let loaded: ReadonlySet<string> | null = null
let pending: Promise<ReadonlySet<string>> | null = null

/** The capability names in a `/health` body; anything else in the list is ignored. */
export function capabilityNames(body: { capabilities?: unknown } | null | undefined): ReadonlySet<string> {
  const list = body?.capabilities
  return Array.isArray(list) ? new Set(list.filter((c): c is string => typeof c === 'string')) : NONE
}

export function fetchApiCapabilities(): Promise<ReadonlySet<string>> {
  if (loaded) return Promise.resolve(loaded)
  if (pending) return pending
  if (getBillingApiBaseUrl() === null) return Promise.resolve(NONE)
  pending = fetchApiVersion()
    .then((body) => {
      loaded = capabilityNames(body)
      return loaded
    })
    // Not kept: the next page load asks again.
    .catch(() => NONE)
    .finally(() => {
      pending = null
    })
  return pending
}

/** The API's capabilities, or `null` until they've been read. Reads nothing while `enabled` is false. */
export function useApiCapabilities(enabled = true): ReadonlySet<string> | null {
  const [capabilities, setCapabilities] = useState(loaded)
  useEffect(() => {
    if (!enabled || capabilities) return
    let live = true
    void fetchApiCapabilities().then((c) => {
      if (live) setCapabilities(c)
    })
    return () => {
      live = false
    }
  }, [enabled, capabilities])
  return capabilities
}
