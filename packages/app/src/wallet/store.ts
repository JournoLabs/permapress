import { readUserChoseDisconnect } from '~/helpers/syncInAppWalletAuthToken'
import type { WalletState } from './types'

/*
 * Who is signed in. A module store rather than a context, so a wallet provider can load after the
 * app has rendered, and code outside React can read it.
 */

/** Until a provider answers. After a sign-out in this tab nothing is restored, so nothing is waited for. */
const unanswered = (): WalletState => ({
  status: readUserChoseDisconnect() ? 'signed-out' : 'restoring',
  session: null,
})

let state = unanswered()
const listeners = new Set<() => void>()

export function getWalletState(): WalletState {
  return state
}

/** For the wallet provider. Does nothing when the status and the session object are the same. */
export function setWalletState(next: WalletState): void {
  if (next.status === state.status && next.session === state.session) return
  state = next
  for (const listener of listeners) listener()
}

/** The provider is gone, as when Start fresh mounts the app again. */
export function resetWalletState(): void {
  setWalletState(unanswered())
}

export function subscribeWallet(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Every sign-in names Seed, because the code email comes from Seed Protocol (0297). */
export const SIGN_IN_TITLE = 'Sign in with Seed'

/** What the provider does for the app once it has loaded. */
type WalletHostActions = {
  /** Opens sign-in. Resolves false when the author closes it. */
  signIn(title: string): Promise<boolean>
  signOut(): Promise<void>
}

/** Loads the provider, once at a time. Resolves false when it can't be loaded. */
type WalletHostLoader = () => Promise<boolean>

let host: { actions: WalletHostActions; gone: Promise<false> } | null = null
let loader: WalletHostLoader | null = null
let loading: Promise<boolean> | null = null
let opening: Promise<boolean> | null = null

/** For the provider, while it is mounted. A sign-in still open when it goes resolves false. */
export function registerWalletHost(actions: WalletHostActions): () => void {
  let leave = () => {}
  const mine = { actions, gone: new Promise<false>((resolve) => (leave = () => resolve(false))) }
  host = mine
  return () => {
    if (host === mine) host = null
    leave()
  }
}

/**
 * For `WalletHost`, while it is mounted: how to load the provider. `load` settles once the provider
 * is registered. A load still going when the host unmounts resolves false.
 */
export function setWalletHostLoader(load: WalletHostLoader): () => void {
  let leave = () => {}
  const gone = new Promise<false>((resolve) => (leave = () => resolve(false)))
  const mine = () => Promise.race([load(), gone])
  loader = mine
  loading = null
  return () => {
    if (loader === mine) loader = loading = null
    leave()
  }
}

export function loadWalletHost(): Promise<boolean> {
  if (!loader) return Promise.resolve(false)
  if (loading) return loading
  const mine = loader().finally(() => {
    if (loading === mine) loading = null
  })
  loading = mine
  return mine
}

/** The provider, loading it if it isn't here. A press that waited on a load that failed starts another. */
async function walletHost(): Promise<typeof host> {
  if (host) return host
  const waited = loading !== null
  if (!(await loadWalletHost()) && waited) await loadWalletHost()
  return host
}

/** Longer than a restore takes on a working network. Thirdweb gives a stalled one 15 seconds or more. */
const RESTORE_WAIT_MS = 3000

/** Resolves once no earlier session can still come back, or after `RESTORE_WAIT_MS`. */
function restored(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      stop()
      clearTimeout(timer)
      resolve()
    }
    const stop = subscribeWallet(() => {
      if (state.status !== 'restoring') done()
    })
    const timer = setTimeout(done, RESTORE_WAIT_MS)
    if (state.status !== 'restoring') done()
  })
}

async function openSignIn(title: string): Promise<boolean> {
  const early = !host
  const ready = await walletHost()
  if (!ready) return false
  if (early) {
    // The press came before anyone knew who was signed in. Don't ask someone whose session comes back.
    await Promise.race([restored(), ready.gone])
    if (state.session) return true
  }
  return Promise.race([ready.actions.signIn(title), ready.gone])
}

/**
 * Opens sign-in, once it has loaded. Resolves false when the author closes it, or when it can't be
 * loaded. Pressed again while one is open, it answers with that one.
 */
export function signIn(title = SIGN_IN_TITLE): Promise<boolean> {
  if (opening) return opening
  opening = openSignIn(title).finally(() => {
    opening = null
    for (const listener of listeners) listener()
  })
  for (const listener of listeners) listener()
  return opening
}

export function isSigningIn(): boolean {
  return opening !== null
}

export async function signOut(): Promise<void> {
  await (await walletHost())?.actions.signOut()
}
