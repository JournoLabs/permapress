import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { usePublishProcessesState, type PublishProcessRecord } from '@seedprotocol/publish'
import { isLive } from 'durable-runs'
import { useRuns } from 'durable-runs/react'
import { UNNAMED } from '@permapress/imprint'
import { itemValue, findItem } from '~/helpers/portfolioStore'
import { publishCardRun } from '~/helpers/publishCardRun'
import { usePublishLockHolders, usePublishWalletAddresses } from '~/hooks/usePublishLockHolders'
import { cardModel, leavesWhenOpened, type CardModel, type CardRun } from '~/helpers/runningCard'
import { addWorkCardRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { claimCardRun, STAND_IN_CLAIM_KIND } from '~/claim/claimRun'
import { authorsCardRun } from '~/services/feedMapClose/feedMapAuthorsRun'
import { feedMapCardRun } from '~/services/feedMapClose/feedMapCloseRun'
import { supportRequestCardRun } from '~/services/supportRequest/supportRequestRun'
import { runs } from '~/services/runs/appRuns'

/** Rows report results only from this page load; Runs keeps the rest. */
const LOADED_AT = Date.now()
/** A finished row leaves ten seconds after the author next does something (0262). */
const DONE_LINGER_MS = 10_000

/* ------------------------------------------------------------------ rows the author put away */

// Seed's publish rows have no dismissed flag of their own, so this is for this page load.
const putAway = new Set<string>()
const putAwayListeners = new Set<() => void>()
let putAwayVersion = 0

function putAwayRow(key: string) {
  if (putAway.has(key)) return
  putAway.add(key)
  putAwayChanged()
}

function putAwayChanged() {
  putAwayVersion += 1
  for (const listener of putAwayListeners) listener()
}

function usePutAwayVersion(): number {
  return useSyncExternalStore(
    (listener) => {
      putAwayListeners.add(listener)
      return () => putAwayListeners.delete(listener)
    },
    () => putAwayVersion,
  )
}

/** An app run remembers it across loads. */
export function dismissCardRun(row: CardRun): void {
  putAwayRow(row.key)
  if (row.key.startsWith('run:')) void runs.dismiss(row.key.slice('run:'.length))
  if (row.key === 'add-work') {
    for (const run of runs.snapshot()) {
      if (run.kind === 'add-work' && !isLive(run.status)) {
        void runs.dismiss(run.id)
      }
    }
  }
}

/** Runs whose page says why they stopped, then dismisses them itself. */
const PAGE_SAYS_WHY = new Set(['feed-map-close', 'feed-map-authors'])
/** Those opened from the card, by the `updatedAt` they had: tried again, a run is on the card again. */
const openedAt = new Map<string, number>()

/**
 * Puts away a row that has ended (`leavesWhenOpened`). A feed map run that didn't finish only leaves
 * the card: dismissing it here would take the reason from the page it opens.
 */
export function openCardRun(row: CardRun): void {
  if (!leavesWhenOpened(row)) return
  const run = row.phase === 'failed' ? runs.snapshot().find((found) => `run:${found.id}` === row.key) : undefined
  if (!run || !PAGE_SAYS_WHY.has(run.kind)) {
    dismissCardRun(row)
    return
  }
  openedAt.set(run.id, run.updatedAt)
  putAwayChanged()
}

/* ------------------------------------------------------------------ names and seconds */

const NAME_PROPERTY: Record<string, string> = {
  Post: 'title',
  Publication: 'name',
  Identity: 'displayName',
  Portfolio: 'name',
  PortfolioClip: 'title',
}

/** A publish card's name for a record with none, by its model (0315). */
const unnamed = (modelName: string): string =>
  UNNAMED[modelName as keyof typeof UNNAMED] ?? `Untitled ${modelName.toLowerCase()}`

/** Record names by local id, read once each. */
function usePublishNames(records: PublishProcessRecord[]): Map<string, string> {
  const [names, setNames] = useState(() => new Map<string, string>())
  const wanted = records.map((record) => `${record.modelName}\u0000${record.seedLocalId}`).join('\n')
  useEffect(() => {
    let current = true
    for (const entry of wanted ? wanted.split('\n') : []) {
      const [modelName, seedLocalId] = entry.split('\u0000') as [string, string]
      if (names.has(seedLocalId)) continue
      void findItem(modelName, seedLocalId)
        .then((item) => {
          const value = item ? itemValue(item as never, NAME_PROPERTY[modelName] ?? 'title') : undefined
          const name = typeof value === 'string' && value.trim() ? value.trim() : unnamed(modelName)
          if (current) setNames((prev) => new Map(prev).set(seedLocalId, name))
        })
        .catch(() => {})
    }
    return () => {
      current = false
    }
  }, [wanted]) // eslint-disable-line react-hooks/exhaustive-deps
  return names
}

// When this tab first saw a publish at a step: Seed doesn't save when its step began.
const stepSeenAt = new Map<string, number>()
function stepSince(key: string): number {
  if (!stepSeenAt.has(key)) stepSeenAt.set(key, Date.now())
  return stepSeenAt.get(key)!
}

/** Ticks each second while something on the card is live, so its seconds move. */
function useNow(live: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!live) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [live])
  return now
}

/* ------------------------------------------------------------------ the card */

export function useRunningCard(): { card: CardModel | null; runs: CardRun[] } {
  const { records } = usePublishProcessesState()
  const appRuns = useRuns(runs)
  const version = usePutAwayVersion()
  const publishRecords = useMemo(() => records ?? [], [records])
  const names = usePublishNames(publishRecords)
  const holders = usePublishLockHolders()
  const walletAddresses = usePublishWalletAddresses()

  const cardRuns = useMemo(() => {
    // A feed map's or a claim's own row covers the publishes it starts.
    const coveredSeeds = new Set(
      appRuns
        .filter(
          (run) =>
            (run.kind === 'feed-map-close' || run.kind === 'feed-map-authors' || run.kind === STAND_IN_CLAIM_KIND) &&
            isLive(run.status),
        )
        .flatMap((run) => run.subjects),
    )
    const out: CardRun[] = []
    for (const record of publishRecords) {
      if (coveredSeeds.has(record.seedLocalId)) continue
      const row = publishCardRun({
        record,
        name: names.get(record.seedLocalId) ?? unnamed(record.modelName),
        loadedAt: LOADED_AT,
        stepSince,
        holder: holders.get(record.seedLocalId),
        walletAddresses,
      })
      if (row) out.push(row)
    }
    for (const run of appRuns) {
      const row =
        run.kind === 'feed-map-close'
          ? feedMapCardRun(run, LOADED_AT)
          : run.kind === 'feed-map-authors'
            ? authorsCardRun(run, LOADED_AT)
            : run.kind === 'support-request'
              ? supportRequestCardRun(run, LOADED_AT)
              : run.kind === STAND_IN_CLAIM_KIND
                ? claimCardRun(run, LOADED_AT)
                : null
      if (row && openedAt.get(run.id) !== run.updatedAt) out.push(row)
    }
    const addWork = addWorkCardRun(
      appRuns.filter((run) => run.kind === 'add-work'),
      LOADED_AT,
    )
    if (addWork) out.push(addWork)
    return out.filter((row) => !putAway.has(row.key))
  }, [appRuns, publishRecords, names, holders, walletAddresses, version]) // eslint-disable-line react-hooks/exhaustive-deps

  // A finished row stays until the author does something, then ten seconds more.
  const doneKeys = cardRuns.filter((row) => row.phase === 'done').map((row) => row.key).join('\n')
  useEffect(() => {
    if (!doneKeys) return
    const keys = doneKeys.split('\n')
    let timer: ReturnType<typeof setTimeout> | undefined
    const onActivity = () => {
      window.removeEventListener('pointerdown', onActivity, true)
      window.removeEventListener('keydown', onActivity, true)
      // The nav and the TopBar each read the card; putting a row away is idempotent.
      timer = setTimeout(() => {
        for (const key of keys) putAwayRow(key)
        for (const key of keys) if (key.startsWith('run:')) void runs.dismiss(key.slice('run:'.length))
      }, DONE_LINGER_MS)
    }
    window.addEventListener('pointerdown', onActivity, true)
    window.addEventListener('keydown', onActivity, true)
    return () => {
      window.removeEventListener('pointerdown', onActivity, true)
      window.removeEventListener('keydown', onActivity, true)
      if (timer) clearTimeout(timer)
    }
  }, [doneKeys])

  const live = cardRuns.some((row) => row.phase === 'live')
  const now = useNow(live)
  const card = useMemo(() => cardModel(cardRuns, now), [cardRuns, now])
  return { card, runs: cardRuns }
}
