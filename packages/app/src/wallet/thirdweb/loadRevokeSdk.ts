import { removeAutomationSessionKey, revokePublishAutomation } from '@seedprotocol/publish/thirdweb'
import type { RevokeSdk } from '~/helpers/keyRemoval'
import { connectManagedWallet } from '~/wallet/thirdweb/managedWallet'

/** Seed's calls behind `revokeFor`, signed by the connected managed account as Seed's disconnect is. */
export async function loadRevokeSdk(): Promise<RevokeSdk> {
  const [publish, eas] = await Promise.all([
    import('@seedprotocol/publish'),
    import('@seedprotocol/eas'),
  ])
  return {
    revokePublishAutomation: (p) => revokePublishAutomation(p),
    removeAutomationSessionKey: (p) => removeAutomationSessionKey(p),
    liveAuthorizationUids: async ({ managedAddress, sessionKeyAddress }) => {
      const rows = await eas.getPublishAuthorizationFromEas({
        identities: [managedAddress],
        sessionKeys: [sessionKeyAddress],
        excludeRevoked: true,
      })
      return rows.map((row) => row.id)
    },
    revokeAuthorization: async (uid) => {
      await publish.revokePublishAuthorization({
        wallet: await connectManagedWallet(),
        uid,
      })
    },
  }
}
