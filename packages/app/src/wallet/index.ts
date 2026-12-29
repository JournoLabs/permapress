import { useSyncExternalStore } from 'react'
import { getWalletState, isSigningIn, subscribeWallet } from './store'
import type { WalletSession, WalletStatus } from './types'

export { signIn, signOut, SIGN_IN_TITLE } from './store'
export type { WalletSession, WalletStatus } from './types'

/** The signed-in wallet, or null. The object stays the same until its account or chain changes. */
export function useWalletSession(): WalletSession | null {
  return useSyncExternalStore(subscribeWallet, () => getWalletState().session)
}

/** Tells signed out from a session that may still be restored. */
export function useWalletStatus(): WalletStatus {
  return useSyncExternalStore(subscribeWallet, () => getWalletState().status)
}

/** A sign-in is open, or waiting for its code to load. */
export function useSigningIn(): boolean {
  return useSyncExternalStore(subscribeWallet, isSigningIn)
}
