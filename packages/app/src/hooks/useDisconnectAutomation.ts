import { useCallback } from 'react'
import { revokePublishAutomation } from '@seedprotocol/publish/thirdweb'
import { fetchAutomationGrant, revokeAutomationGrantLocal } from '~/helpers/autoPublishApi'
import { disconnectFailedFact } from '~/helpers/feedPipelineFacts'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'

/**
 * Disconnect automation: the wallet revokes PermaPress's key, then the server pauses the wallet's
 * pipelines. `after` runs once both are done.
 */
export function useDisconnectAutomation({
  setError,
  setStatusNote,
  withSession,
}: Pick<FeedMapStatus, 'setError' | 'setStatusNote' | 'withSession'>) {
  return useCallback(
    async (after: (token: string) => Promise<void>) => {
      setError(null)
      setStatusNote(null)
      await withSession('Sign in to billing to disconnect automation.', async (token) => {
        const grant = await fetchAutomationGrant(token)
        if (grant.managedAddress && grant.sessionKeyAddress && grant.authorizationUid) {
          setStatusNote('Revoke publish automation in your wallet…')
          try {
            await revokePublishAutomation({
              managedAddress: grant.managedAddress,
              sessionKeyAddress: grant.sessionKeyAddress,
              authorizationUid: grant.authorizationUid,
            })
          } catch (err) {
            // Stop here: revoking only on the server would leave PermaPress's key on the account
            // while saying it was removed (0219).
            console.warn('revokePublishAutomation failed', err)
            setStatusNote(null)
            setError(disconnectFailedFact(formatPublishFailureMessage(err)))
            return
          }
        }
        await revokeAutomationGrantLocal(token, { disablePipelines: true })
        await after(token)
      })
    },
    [setError, setStatusNote, withSession],
  )
}
