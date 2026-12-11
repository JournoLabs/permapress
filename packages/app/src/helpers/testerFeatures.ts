import { useEffect, useState } from 'react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { fetchTesterFeatures } from '~/helpers/billingApi'

/**
 * The tester-only flags the API has on for the signed-in wallet (0305), read once per billing JWT
 * and shared by every `useFeature`. A new token, or none, drops the last answer.
 */
let read: { token: string; features: Promise<ReadonlySet<string>> } | null = null
const NONE: ReadonlySet<string> = new Set()

/** The list for `token`, shared while it lasts. A failed read is none and isn't kept: the next asks again. */
export function testerFeaturesFor(
  token: string,
  fetch: (token: string) => Promise<ReadonlySet<string>> = fetchTesterFeatures,
): Promise<ReadonlySet<string>> {
  if (read?.token === token) return read.features
  const mine = {
    token,
    features: fetch(token).catch(() => {
      if (read === mine) read = null
      return NONE
    }),
  }
  read = mine
  return mine.features
}

/**
 * The names `/api/auth/features` lists for this billing session, or `null` while it is read or
 * without a session. Asks nothing while `enabled` is false or nobody is signed in.
 */
export function useTesterFeatures(enabled: boolean): ReadonlySet<string> | null {
  const { token } = useBillingSession()
  const key = enabled ? token : null
  const [answer, setAnswer] = useState<{ token: string; features: ReadonlySet<string> } | null>(null)
  useEffect(() => {
    if (!key) {
      if (enabled) read = null
      return
    }
    let live = true
    void testerFeaturesFor(key).then((features) => {
      if (live) setAnswer({ token: key, features })
    })
    return () => {
      live = false
    }
  }, [key, enabled])
  return key && answer?.token === key ? answer.features : null
}
