import { useCallback, useEffect } from 'react'
import { useLocation } from 'react-router'
import { useActiveAccount } from 'thirdweb/react'
import { useRuns } from '@permapress/runs/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { useStartStore } from '~/helpers/gettingStarted'
import { fetchSupportRequest, markSupportRequestSeen } from '~/helpers/supportRequestApi'
import { supportRequestStore, useSupportRequestState } from '~/helpers/supportRequestStore'
import { useSignOutHold } from '~/hooks/useRunHold'
import { runs } from '~/services/runs/appRuns'
import { SUPPORT_REQUEST_KIND } from '~/services/supportRequest/supportRequestRun'
import { useSupportSession } from '~/support/SupportSessionContext'

/** Where the modal never opens by itself: an editor, or a page the author is filling in. */
const BUSY_PATH = /\/(edit|new|import)(\/|$)|^\/auto-publish\/(draft\/|\d)/

/**
 * Hosted once, in `App` (0261): reads the wallet's open support request and opens its modal by
 * itself once per request on this device. Only for the owner with a billing session for the
 * connected wallet; support mode never sees a request.
 */
export function useSupportRequestHost(): void {
  const account = useActiveAccount()
  const address = account?.address?.toLowerCase()
  const { billingEnabled, token, sessionAddress } = useBillingSession()
  const support = useSupportSession().active
  const owner = billingEnabled && !support && token && address && sessionAddress === address ? token : null

  const { request, modalOpen, openWhenLoaded } = useSupportRequestState()
  const startOpen = useStartStore().modalOpen
  const working = useSignOutHold() !== null
  const { pathname } = useLocation()

  const load = useCallback(async () => {
    if (!owner) {
      supportRequestStore.setRequest(null)
      return
    }
    try {
      supportRequestStore.setRequest(await fetchSupportRequest(owner))
    } catch (err) {
      // Nothing is offered on behalf of a read that failed; the next focus tries again.
      console.warn('[support-request] Couldn’t read the open request', err)
    }
  }, [owner])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const onFocus = () => void load()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  // Read again when a press ends, so the block and the modal follow the server's checks.
  const ended = useRuns(runs, { kind: SUPPORT_REQUEST_KIND, live: false })
    .map((run) => `${run.id}:${run.status}`)
    .join(',')
  useEffect(() => {
    if (ended) void load()
  }, [ended, load])

  useEffect(() => {
    if (!request || !owner || modalOpen) return
    const asked = openWhenLoaded
    if (!asked) {
      if (supportRequestStore.hasOpenedHere(request.id)) return
      // Never over Start, an editor, or a run that's working (0261).
      if (startOpen || working || BUSY_PATH.test(pathname)) return
    }
    supportRequestStore.markOpenedHere(request.id)
    supportRequestStore.open()
    if (!request.seenAt) void markSupportRequestSeen(owner, request.id).catch(() => {})
  }, [request, owner, modalOpen, openWhenLoaded, startOpen, working, pathname])
}
