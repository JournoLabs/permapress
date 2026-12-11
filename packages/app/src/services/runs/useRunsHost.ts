import { useEffect } from 'react'
import { useActiveAccount } from 'thirdweb/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { getAppChain } from '~/helpers/chain'
import { useIsClientReady } from '~/hooks/useIsClientReady'
import { runs } from '~/services/runs/appRuns'
import { runAccess } from '~/services/runs/runAccess'
import { useSupportSession } from '~/support/SupportSessionContext'

/** Hosted once, in `App`: tells the runs who this session is, and what has arrived. */
export function useRunsHost(): void {
  const account = useActiveAccount()
  const address = account?.address?.toLowerCase()
  const { token, ensureSession } = useBillingSession()
  const supportSession = useSupportSession()
  const support = supportSession.active
  const supportToken = supportSession.active ? supportSession.token : null
  const seedReady = useIsClientReady()

  useEffect(() => {
    runAccess.billingToken = token
    runAccess.supportToken = supportToken
    runAccess.ensureBillingSession = ensureSession
    if (token || supportToken) void runs.nudge('session')
  }, [token, supportToken, ensureSession])

  useEffect(() => {
    runAccess.account = account ?? null
    if (account) void runs.nudge('wallet')
  }, [account])

  useEffect(() => {
    // Another account's or support mode's work doesn't resume under this session.
    runAccess.scope = `${getAppChain().id}:${address ?? 'signed-out'}${support ? ':support' : ''}`
    void runs.sweep()
  }, [address, support])

  useEffect(() => {
    runAccess.seedReady = seedReady
    if (seedReady) void runs.nudge('seed')
  }, [seedReady])
}
