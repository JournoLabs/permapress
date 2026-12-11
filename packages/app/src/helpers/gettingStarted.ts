import { useSyncExternalStore } from 'react'

/** Where the author's posts are now (0191). The answer decides the steps. */
export type StartPath = 'feed' | 'url' | 'write'

/** First-time notes (0194). Each shows once per device. */
export type FirstTimeNoteKey = 'publish' | 'live'

/**
 * First-run state, per device (0191–0194). Steps are never stored: they are derived from what the
 * app can see (0192). This holds only the author's answer and what they have already been shown.
 */
type StartState = {
  path: StartPath | null
  /** Hide in the sidebar block, or *You're set up* seen in an earlier session. */
  hidden: boolean
  /** The modal opens by itself once. */
  autoOpened: boolean
  /** The three cards were read or skipped (0193). */
  howDone: boolean
  notes: Partial<Record<FirstTimeNoteKey, true>>
  /** Session that first saw a published post. A later session hides the block. */
  liveSession: string | null
}

const STORAGE_KEY = 'permapress_start'
const SESSION_KEY = 'permapress_start_session'

const EMPTY: StartState = {
  path: null,
  hidden: false,
  autoOpened: false,
  howDone: false,
  notes: {},
  liveSession: null,
}

function readState(): StartState {
  if (typeof localStorage === 'undefined') return EMPTY
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<StartState>
    return { ...EMPTY, ...parsed, notes: { ...parsed.notes } }
  } catch {
    return EMPTY
  }
}

function writeState(next: StartState): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* ignore quota / private mode: the modal still works for this session */
  }
}

/** One id per browser session, so *You're set up* can last exactly one session. */
function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = Math.random().toString(36).slice(2)
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return 'session'
  }
}

let state: StartState = readState()
/** Not persisted: whether the Start modal is open right now. */
let modalOpen = false
const listeners = new Set<() => void>()

type Snapshot = StartState & { modalOpen: boolean; session: string }
let snapshot: Snapshot = { ...state, modalOpen, session: sessionId() }

function emit(): void {
  snapshot = { ...state, modalOpen, session: snapshot.session }
  listeners.forEach((l) => l())
}

function update(patch: Partial<StartState>): void {
  state = { ...state, ...patch }
  writeState(state)
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useStartStore(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot)
}

export const startStore = {
  setPath: (path: StartPath) => update({ path }),
  hide: () => {
    modalOpen = false
    update({ hidden: true })
  },
  setHowDone: (howDone: boolean) => update({ howDone }),
  markAutoOpened: () => update({ autoOpened: true }),
  seeNote: (key: FirstTimeNoteKey) => update({ notes: { ...state.notes, [key]: true } }),
  hasSeenNote: (key: FirstTimeNoteKey) => state.notes[key] === true,
  /** First sight of a published post: the block says *You're set up* for this session only. */
  observeLive: () => {
    if (state.liveSession == null) update({ liveSession: snapshot.session })
    else if (state.liveSession !== snapshot.session && !state.hidden) update({ hidden: true })
  },
  open: () => {
    modalOpen = true
    emit()
  },
  close: () => {
    modalOpen = false
    emit()
  },
}
