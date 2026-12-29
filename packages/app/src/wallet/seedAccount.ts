import type { Item } from '@seedprotocol/sdk'
import type { CreatePublishOptions, PublishWallet } from '@seedprotocol/publish'
import type { RevokeSdk } from '~/helpers/keyRemoval'

/*
 * What only a Seed account can do. Each function loads the Thirdweb code it needs when it is
 * called, so a page can import this without loading Thirdweb.
 */

/**
 * Starts a publish from the signed-in Seed account's ManagedAccount. Seed finds the wallet itself:
 * with the modular executor, which the app always sets (0228), it doesn't read the account argument.
 */
export async function publishFromSeedAccount(
  item: Item<any>,
  getAddressForPublish: () => Promise<string | null>,
  options?: CreatePublishOptions,
) {
  const { ensureSmartWalletThenPublish } = await import('./thirdweb/publish')
  return ensureSmartWalletThenPublish(item, null, getAddressForPublish, options)
}

/** The signed-in person's managed account, as the wallet to send with. */
export async function connectManagedWallet(): Promise<PublishWallet> {
  return (await import('./thirdweb/managedWallet')).connectManagedWallet()
}

/** The address that attests the signed-in person's records. Rejects when it can't be connected. */
export async function managedAddress(): Promise<string> {
  return (await import('./thirdweb/managedWallet')).managedAddress()
}

/** The same address by Seed's own lookup, on the app's chain. */
export async function connectedManagedAddress(): Promise<string> {
  return (await import('./thirdweb/managedWallet')).connectedManagedAddress()
}

/** `deployManagedAccount` for `initPublish`. */
export async function deployManagedAccountForPublish(params: {
  managedAddress: string
  managedSigningAccount: PublishWallet
}): Promise<void> {
  const deploy = await import('./thirdweb/deployManagedAccountForPublish')
  return deploy.deployManagedAccountForPublish(params)
}

/** Enrolls the session key Auto-publish signs with, or does nothing for an active grant. */
export async function enrollAutomation(token: string, onNote?: (note: string) => void) {
  return (await import('./thirdweb/enrollAutomation')).enrollAutomation(token, onNote)
}

/** Takes Auto-publish's key off the managed account and revokes its authorization. */
export async function revokePublishAutomation(params: {
  managedAddress: string
  sessionKeyAddress: string
  authorizationUid: string
}): Promise<void> {
  return (await import('./thirdweb/publish')).revokePublishAutomation(params)
}

/** Seed's calls behind `revokeFor`. */
export async function loadRevokeSdk(): Promise<RevokeSdk> {
  return (await import('./thirdweb/loadRevokeSdk')).loadRevokeSdk()
}

/** The address the factory gives this admin's managed account, deployed or not. */
export async function smartWalletAddressFor(admin: string): Promise<string> {
  return (await import('./thirdweb/publish')).getSmartWalletAddressForAdmin(admin)
}

export async function isSmartWalletDeployed(address: string): Promise<boolean> {
  return (await import('./thirdweb/publish')).isSmartWalletDeployed(address)
}

/** Whether `wallet` administers the managed account. */
export async function readManagedAccountAdminStatus(managed: string, wallet: string) {
  const activation = await import('./thirdweb/modularSignerActivation')
  return activation.readManagedAccountAdminStatus(managed, wallet)
}
