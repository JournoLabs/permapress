import { useSyncExternalStore } from 'react'
import type { SupportRequest } from '~/helpers/supportRequestApi'

/**
 * The open support request (0261) and its modal, shared by the host, the modal, the sidebar block and
 * the `/support-request` page. `request` is undefined until a read has finished, so nothing is drawn
 * on behalf of a check that hasn't answered (principle 83).
 */
type State = {
  request: SupportRequest | null | undefined
  modalOpen: boolean
  /** Asked for by the email's link: open once the request has loaded, whether or not it opened before. */
  openWhenLoaded: boolean
}

/** Requests that have opened by themselves on this device. Each opens itself once per device. */
const OPENED_KEY = 'permapress_support_requests_opened'

let state: State = { request: undefined, modalOpen: false, openWhenLoaded: false }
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
  setRequest: (request: SupportRequest | null | undefined) => set({ request }),
  open: () => set({ modalOpen: true, openWhenLoaded: false }),
  close: () => set({ modalOpen: false }),
  openWhenLoaded: () => set({ openWhenLoaded: true }),
  hasOpenedHere: (id: number) => readOpened().includes(id),
  markOpenedHere: (id: number) => {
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
