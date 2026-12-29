import type { PublishWallet } from '@seedprotocol/publish'

/** The signed-in person's wallet, whichever way they signed in. */
export type WalletSession = {
  kind: 'seed-account' | 'own-wallet'
  /** The account that signs; billing's `sub`. */
  address: string
  /** The key that administers the ManagedAccount. The same as `address` unless the wallet is a smart account. */
  adminAddress: string
  /** Null until the wallet has been registered with Seed. */
  managedAddress: string | null
  chain: { id: number; name?: string } | null
  signMessage(message: string): Promise<string>
  /** `publisherAddress`: the address a saved run publishes for, when it isn't the wallet's own. */
  publishWallet(publisherAddress?: string | null): Promise<PublishWallet>
}

/** `restoring`: a session from an earlier visit may still come back. */
export type WalletStatus = 'restoring' | 'connecting' | 'signed-out' | 'signed-in'

export type WalletState = { status: WalletStatus; session: WalletSession | null }
