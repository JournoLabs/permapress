import { getContract, readContract } from 'thirdweb'
import { getClient, isSmartWalletDeployed } from '@seedprotocol/publish/thirdweb'
import { getAppChain } from '~/wallet/thirdweb/appChain'

export type ManagedAccountAdminStatus = {
  admin: boolean
}

/**
 * Whether the in-app wallet administers the publishing ManagedAccount. Since the contract rollout,
 * publishes are UserOps from the account itself and the in-app wallet is its admin, not a session
 * signer. Undeployed accounts report no admin (not a verify failure) so Settings stays honest
 * before the first publish deploys the contract.
 */
export async function readManagedAccountAdminStatus(
  managedAddress: string,
  walletAddress: string,
): Promise<ManagedAccountAdminStatus> {
  if (!(await isSmartWalletDeployed(managedAddress))) {
    return { admin: false }
  }

  const admin = await readContract({
    contract: getContract({ client: getClient(), chain: getAppChain(), address: managedAddress }),
    method: 'function isAdmin(address signer) view returns (bool)',
    params: [walletAddress],
  })

  return { admin }
}
