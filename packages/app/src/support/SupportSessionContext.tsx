import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FC,
  type ReactNode,
} from 'react'
import { fetchSupportSession, type SupportSessionResponse } from '~/helpers/billingApi'
import { isBillingEnabled } from '~/helpers/permapressApi'
import { decodeSupportTokenClaims } from '~/helpers/jwtPayload'
import { readOwnerRecords, type OwnerRecordRow } from '~/helpers/supportOwnerRecords'
import { supportRefusalFor, type SupportRefusal } from './supportCopy'
import { readSupportToken } from './supportToken'

export type SupportSessionValue =
  | { active: false }
  | {
      active: true
      token: string
      /** Null while loading, and when the first load was refused or failed. */
      session: SupportSessionResponse | null
      refusal: SupportRefusal | null
      /** The first load got no answer. Not a refusal: a reload asks again. */
      loadFailed: boolean
      /** The owner's publications and identities, read by attester; null while loading. */
      records: { publications: OwnerRecordRow[]; identities: OwnerRecordRow[] } | null
      recordsError: string | null
      /** Call with an API error: true when it was a refusal and the page is now read-only. */
      noteRefusal: (err: unknown) => boolean
    }

const inactive: SupportSessionValue = { active: false }
export type { SupportRefusal }

const SupportSessionContext = createContext<SupportSessionValue>(inactive)

export const SupportSessionProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [token] = useState(() => (isBillingEnabled() ? readSupportToken() : null))
  const [session, setSession] = useState<SupportSessionResponse | null>(null)
  const [refusal, setRefusal] = useState<SupportRefusal | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [records, setRecords] = useState<
    { publications: OwnerRecordRow[]; identities: OwnerRecordRow[] } | null
  >(null)
  const [recordsError, setRecordsError] = useState<string | null>(null)

  const noteRefusal = useCallback((err: unknown) => {
    const next = supportRefusalFor(err)
    if (next) setRefusal(next)
    return next !== null
  }, [])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchSupportSession(token)
      .then((s) => {
        if (!cancelled) setSession(s)
      })
      .catch((err) => {
        if (cancelled) return
        if (noteRefusal(err)) return
        console.warn('fetchSupportSession failed', err)
        setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [token, noteRefusal])

  const attesters = session?.attesters.join(',')
  useEffect(() => {
    if (!attesters) return
    let cancelled = false
    readOwnerRecords(attesters.split(','))
      .then((r) => {
        if (!cancelled) setRecords(r)
      })
      .catch((err) => {
        if (!cancelled) setRecordsError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [attesters])

  // The token runs out after an hour; say so before a write is refused.
  useEffect(() => {
    if (!token) return
    const left = (decodeSupportTokenClaims(token)?.exp ?? 0) * 1000 - Date.now()
    const timer = window.setTimeout(() => setRefusal((r) => r ?? 'ended'), Math.max(0, left))
    return () => window.clearTimeout(timer)
  }, [token])

  const value = useMemo((): SupportSessionValue => {
    if (!token) return inactive
    return { active: true, token, session, refusal, loadFailed, records, recordsError, noteRefusal }
  }, [token, session, refusal, loadFailed, records, recordsError, noteRefusal])

  return <SupportSessionContext.Provider value={value}>{children}</SupportSessionContext.Provider>
}

export function useSupportSession(): SupportSessionValue {
  return useContext(SupportSessionContext)
}
