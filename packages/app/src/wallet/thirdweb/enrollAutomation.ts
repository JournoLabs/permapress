import { getPublishConfig } from '@seedprotocol/publish'
import {
  enrollPublishAutomation,
  ensureManagedAccountReady,
  getConnectedManagedAccountAddress,
} from '@seedprotocol/publish/thirdweb'
import {
  confirmAutomationGrant,
  fetchAutomationGrant,
  prepareAutomationGrant,
} from '~/helpers/autoPublishApi'
import { ensureAutomationSchemas } from '~/helpers/automationSchemas'
import { getAppChain } from '~/wallet/thirdweb/appChain'

/**
 * Enrolls the session key Auto-publish signs with, or does nothing for an active grant. Safe to run
 * again: a repeat that re-enrolls leaves an old key on the account, which 0261 records. `onNote`
 * says what it's doing for whoever is watching; a run resumed on a later load has nobody.
 */
export async function enrollAutomation(token: string, onNote: (note: string) => void = () => {}) {
  const managedStatus = await ensureManagedAccountReady()
  if (managedStatus.kind !== 'ready') {
    throw new Error(
      'Could not connect your ManagedAccount. Reconnect your wallet and try again.',
    )
  }
  const managedAddress =
    managedStatus.managedAddress ||
    (await getConnectedManagedAccountAddress(getAppChain()))
  if (!managedAddress) {
    throw new Error('ManagedAccount address unavailable.')
  }

  // Before the early return for an active grant: a schema version can add a property later.
  await ensureAutomationSchemas({
    onRegistering: (missing) =>
      onNote(
        missing.length === 1
          ? 'Registering 1 schema Auto-publish needs…'
          : `Registering ${missing.length} schemas Auto-publish needs…`,
      ),
  })

  const prepared = await prepareAutomationGrant(
    token,
    managedAddress,
    getPublishConfig().modularAccountModuleContract?.trim() || undefined,
  )
  if (!prepared.needsEnroll && prepared.status === 'active') {
    return prepared
  }
  if (!prepared.sessionKeyAddress) {
    throw new Error('Prepare automation did not return a session key address.')
  }

  // Installing the key can't be taken back by the server, so read the grant once more first: a key
  // support revoked as exposed (0301), or one another tab replaced, must not go on the account.
  const current = await fetchAutomationGrant(token)
  if (current.status === 'revoked') {
    throw new Error(
      "This publish key was turned off and can't be used again. Turn on Auto-publish again to set up a new one.",
    )
  }
  if (current.sessionKeyAddress?.toLowerCase() !== prepared.sessionKeyAddress.toLowerCase()) {
    throw new Error('Publish automation was set up again in another tab. Try again.')
  }

  // The managed in-app wallet signs without a prompt, so don't ask for an approval.
  onNote('Setting up publish automation…')
  const { authorization } = await enrollPublishAutomation({
    managedAddress,
    sessionKeyAddress: prepared.sessionKeyAddress,
    expiresAt: prepared.expiresAt
      ? Math.floor(new Date(prepared.expiresAt).getTime() / 1000)
      : undefined,
  })
  const confirmed = await confirmAutomationGrant(token, {
    sessionKeyAddress: prepared.sessionKeyAddress,
    authorizationUid: authorization.uid,
  })
  return confirmed
}
