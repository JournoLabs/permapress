import type { PublishWallet } from '@seedprotocol/publish'
import {
  fromThirdwebAccount,
  getClient,
  getConnectedManagedAccountAddress,
  getManagedAccountWallet,
  getPublishThirdwebChain,
} from '@seedprotocol/publish/thirdweb'
import { getAppChain } from '~/wallet/thirdweb/appChain'

async function connect() {
  const managedWallet = getManagedAccountWallet()
  await managedWallet.autoConnect({ client: getClient(), chain: getPublishThirdwebChain() })
  const account = managedWallet.getAccount()
  if (!account) throw new Error('Could not connect the managed publishing account.')
  return account
}

/**
 * The signed-in person's managed account, as the wallet to send with. Seed's helpers fall back to
 * the registered in-app wallet, which isn't the account that attested their records.
 */
export async function connectManagedWallet(): Promise<PublishWallet> {
  return fromThirdwebAccount(await connect(), { kind: 'smart' })
}

/** The address that attests the signed-in person's records. */
export async function managedAddress(): Promise<string> {
  return (await connect()).address
}

/** The same address by Seed's own lookup, on the app's chain. */
export function connectedManagedAddress(): Promise<string> {
  return getConnectedManagedAccountAddress(getAppChain())
}
