import type { Hex } from 'viem'
import { isDesktopRuntime, readRuntimeEnv } from '~/platform/runtimeEnv'

/**
 * The one-off key of a claim link, `/claim/{askUid}#{key}` (0293, 0348). Whoever holds it can
 * claim, so it stays after the `#`, which browsers never send, and leaves the address bar as the
 * app loads. It is kept on this device: the contributor signs in, reloads or comes back tomorrow,
 * and the owner copies the link again. Never log it or put it in an error.
 */
const PREFIX = 'permapress_claim_key:'
const WEB_APP_ORIGIN = 'https://app.permapress.xyz'

/** Where storage is refused, the key lasts as long as the tab. */
const inTab = new Map<string, Hex>()

/** On `/claim/{uid}#{key}`: keeps the key under the Ask's uid and takes it off the URL. True if it had one. */
export function captureClaimKey(): boolean {
  if (typeof window === 'undefined') return false
  const { pathname, search, hash } = window.location
  const askUid = /^\/claim\/(0x[0-9a-f]{64})\/?$/i.exec(pathname)?.[1]
  // A cut-off key is taken off too. `#support=` is another module's.
  if (!askUid || !/^#0x/i.test(hash)) return false
  window.history.replaceState(window.history.state, '', pathname + search)
  // The end of a sentence can follow a pasted link.
  const key = /^#(0x[0-9a-f]{64})(?![0-9a-f])/i.exec(hash)?.[1]
  if (key) saveClaimKey(askUid, key.toLowerCase() as Hex)
  return true
}

const KEY_TAKEN = 'permapress:claim-key'

/**
 * A full link pasted over a cut-off one changes only the fragment, so the page isn't loaded again.
 * Its key is taken then too, ahead of the router and any recorder: call this before they listen.
 */
export function watchClaimKeys(): void {
  window.addEventListener(
    'popstate',
    () => {
      if (captureClaimKey()) window.dispatchEvent(new window.Event(KEY_TAKEN))
    },
    { capture: true },
  )
  // Its `newURL` still holds the key.
  window.addEventListener(
    'hashchange',
    (e) => {
      if (/\/claim\/0x[0-9a-f]{64}\/?(\?[^#]*)?#0x/i.test(`${e.newURL} ${e.oldURL}`)) e.stopImmediatePropagation()
    },
    { capture: true },
  )
}

/** Runs `then` when an open page's link brings a key. Returns the way to stop. */
export function onClaimKey(then: () => void): () => void {
  window.addEventListener(KEY_TAKEN, then)
  return () => window.removeEventListener(KEY_TAKEN, then)
}

export function claimKeyFor(askUid: string): Hex | null {
  const uid = askUid.toLowerCase()
  const kept = inTab.get(uid)
  if (kept) return kept
  try {
    return localStorage.getItem(PREFIX + uid) as Hex | null
  } catch {
    return null
  }
}

export function saveClaimKey(askUid: string, key: Hex): void {
  const uid = askUid.toLowerCase()
  inTab.set(uid, key)
  try {
    localStorage.setItem(PREFIX + uid, key)
  } catch {
    /* private mode, or full: the tab still has it */
  }
}

export function forgetClaimKey(askUid: string): void {
  const uid = askUid.toLowerCase()
  inTab.delete(uid)
  try {
    localStorage.removeItem(PREFIX + uid)
  } catch {
    /* nothing was kept */
  }
}

/** The web app's origin, on desktop too, whose own address no one else can open. */
function webAppOrigin(): string {
  if (!isDesktopRuntime()) return window.location.origin
  // Desktop's API base is the web app's origin (see `VITE_BILLING_API_BASE_URL`).
  const base = readRuntimeEnv('BILLING_API_BASE_URL')
  return base?.startsWith('https://') ? new URL(base).origin : WEB_APP_ORIGIN
}

export function claimLink(askUid: string, key: Hex): string {
  return `${webAppOrigin()}/claim/${askUid}#${key}`
}
