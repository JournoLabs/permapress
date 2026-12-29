import type { PublishWallet } from '@seedprotocol/publish'
import { getAppChain } from '~/wallet/thirdweb/appChain'
import {
  deployManagedAccountViaFactory,
  getClient,
  getModularAccountWallet,
} from '@seedprotocol/publish/thirdweb'
import { refreshOwnedAddressesAfterDeploy } from '~/wallet/thirdweb/syncOwnedAddressesToSeed'

/**
 * ManagedAccount deploy for modular publish prep (`autoDeployManagedAccount`): factory
 * `createAccount` via the modular wallet (sponsorGas), then the owned-address refresh.
 */
export async function deployManagedAccountForPublish(params: {
  managedAddress: string
  managedSigningAccount: PublishWallet
}): Promise<void> {
  const modularWallet = getModularAccountWallet()
  await modularWallet.autoConnect({ client: getClient(), chain: getAppChain() })
  const modularAccount = modularWallet.getAccount()
  const admin = modularWallet.getAdminAccount?.() ?? modularAccount
  if (!admin || !modularAccount) {
    throw new Error('Connect your wallet before publishing.')
  }

  await deployManagedAccountViaFactory({
    adminAddress: admin.address,
    signingAccount: modularAccount,
  })
  await refreshOwnedAddressesAfterDeploy({
    eoaAddress: admin.address,
    smartAddress: params.managedAddress,
    publishWallet: params.managedSigningAccount,
  })
}
