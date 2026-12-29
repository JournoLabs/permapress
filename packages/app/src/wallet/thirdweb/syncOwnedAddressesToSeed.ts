import { setPublishWallet, type PublishWallet } from '@seedprotocol/publish'
import type { Account, Wallet } from 'thirdweb/wallets'
import { toPublishWallet } from '~/wallet/thirdweb/walletAdminAccount'
import { readPublishHoldersAgain } from '~/hooks/usePublishLockHolders'

/**
 * Registers the connected wallet with Seed. setPublishWallet already treats the signer, the tx
 * sender and the publisher as owned; what the app adds is the publisher for new drafts: the
 * ManagedAccount when there is one, else the wallet. Lower-cased, because Seed stamps it as passed.
 */
export async function syncOwnedAddressesToSeed(input: {
  account: Account
  wallet?: Wallet | null
  smartAddress?: string | null
}): Promise<void> {
  const smart = input.smartAddress?.trim() || undefined
  await setPublishWallet({
    ...toPublishWallet({
      account: input.account,
      wallet: input.wallet,
      publisherAddress: smart,
    }),
    publisherAddress: (smart ?? input.account.address).toLowerCase(),
  })
  // Seed sends no event for a wallet change, and a publish no tab runs may now carry on here (0304).
  readPublishHoldersAgain()
}

/**
 * Re-registers after the ManagedAccount deploys. The publish wallet's signer is not the admin EOA
 * here, so the admin is passed as owned; Seed adds the signer, tx sender and publisher.
 */
export async function refreshOwnedAddressesAfterDeploy(input: {
  eoaAddress: string
  smartAddress: string
  publishWallet: PublishWallet
}): Promise<void> {
  await setPublishWallet({
    ...input.publishWallet,
    ownedAddresses: [input.eoaAddress],
    publisherAddress: input.smartAddress.toLowerCase(),
  })
  readPublishHoldersAgain()
}
