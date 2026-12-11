import type { PublishWallet } from '@seedprotocol/publish'
import { fromThirdwebAccount } from '@seedprotocol/publish/thirdweb'
import type { Account, Wallet } from 'thirdweb/wallets'

/**
 * Account used for transactions (smart / modular account when applicable).
 */
export function getExecutionAccount(wallet: Wallet | undefined): Account | undefined {
  return wallet?.getAccount()
}

/**
 * Personal / factory admin account. Falls back to execution when the wallet has no admin indirection (plain EOA).
 */
export function getAdminAccount(wallet: Wallet | undefined): Account | undefined {
  return wallet?.getAdminAccount?.() ?? wallet?.getAccount()
}

/**
 * `fromThirdwebAccount` with the wallet's `kind` set, the same way Seed's ConnectButton sets it.
 * The account is smart when the wallet has a separate admin account, or when it publishes for
 * another address (the ManagedAccount). Otherwise it is a plain key, in-app or injected, and only
 * then may Seed attest straight to EAS.
 */
export function toPublishWallet(input: {
  account: Account
  wallet?: Wallet | null
  publisherAddress?: string | null
}): PublishWallet {
  const signer = input.account.address.toLowerCase()
  const admin = input.wallet?.getAdminAccount?.()?.address?.toLowerCase()
  const publisher = input.publisherAddress?.toLowerCase()
  const isSmart = (!!admin && admin !== signer) || (!!publisher && publisher !== signer)
  return fromThirdwebAccount(input.account, { kind: isSmart ? 'smart' : 'eoa' })
}
