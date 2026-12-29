import { useSyncExternalStore } from 'react'
import type { SupportRequest } from '~/helpers/supportRequestApi'

/**
 * The open support request (0261) and its modal, shared by the host, the modal, the sidebar block and
 * the `/support-request` page. `request` is undefined until a read has finished, so nothing is drawn
 * on behalf of a check that hasn't answered (principle 83).
 */
type State = {
  /** The billing token `request` was read for, or is being read for; null while there is none. */
  readFor: string | null
  request: SupportRequest | null | undefined
  /** The read for `readFor` got no answer, and none is held from before. */
  failed: boolean
  modalOpen: boolean
}

/** Requests that have opened by themselves on this device. Each opens itself once per device. */
const OPENED_KEY = 'permapress_support_requests_opened'
/** The same, for this page load, where storage refuses them. Ids are unique across wallets, so a switch keeps it. */
const openedThisLoad = new Set<number>()

let state: State = { readFor: null, request: undefined, failed: false, modalOpen: false }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readOpened(): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(OPENED_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : []
  } catch {
    return []
  }
}

export const supportRequestStore = {
  /** Another owner, or none: the last one's request goes, and there is no answer yet. */
  startReading: (readFor: string | null) => set({ readFor, request: undefined, failed: false }),
  /** What a read for `token` found. Dropped once another token is the owner's. */
  answer: (token: string, request: SupportRequest | null) => {
    if (token === state.readFor) set({ request, failed: false })
  },
  /** A read for `token` that got no answer. What an earlier one found stays. */
  fail: (token: string) => {
    if (token === state.readFor && state.request === undefined) set({ failed: true })
  },
  open: () => set({ modalOpen: true }),
  close: () => set({ modalOpen: false }),
  hasOpenedHere: (id: number) => openedThisLoad.has(id) || readOpened().includes(id),
  markOpenedHere: (id: number) => {
    openedThisLoad.add(id)
    try {
      localStorage.setItem(OPENED_KEY, JSON.stringify([...readOpened().filter((entry) => entry !== id), id].slice(-20)))
    } catch {
      /* ignore: it opens again next load */
    }
  },
}

export function useSupportRequestState(): State {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
