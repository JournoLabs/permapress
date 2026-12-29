import type { RunNeeds } from '~/helpers/runKinds'

/**
 * The Running card (0262): every run the author started on this device, on one surface. This is the
 * model; `useRunningCard` gathers the runs and `RunningCard` draws them. Each kind of run describes
 * its own row (`publishCardRun`, the kinds' `cardRunOf`), so the card itself knows no kind.
 */
export type CardRun = {
  key: string
  name: string
  /** Where the name goes: the run's page, or the run in Runs. */
  href: string
  needs: RunNeeds
  /** `stopped`: no tab runs it and it waits for the next load (0295). Not live, and not a failure. */
  phase: 'live' | 'done' | 'failed' | 'stopped'
  /** While live and moving: the step, with `since` its start. */
  step?: string
  since?: number
  /** Said in place of a step: a live run waiting, or how it ended. */
  line?: string
  /** A real attestation (principle 08). */
  sealed?: boolean
  /** Another tab runs it, so closing this one doesn't stop it. */
  elsewhere?: boolean
  /** Stopped until this tab's wallet publishes as the run's address; a reload doesn't help. */
  waitsForWallet?: boolean
  /** A publish waiting for Retry: it hasn't ended, and the page it opens has Retry. */
  waitsForRetry?: boolean
  startedAt: number
}

/**
 * Opening a row that has ended is how it's put away (0159). One that is live, waits for the next
 * load (0295) or waits for Retry hasn't ended, so it stays until it does or is dismissed.
 */
export function leavesWhenOpened(run: CardRun): boolean {
  return run.phase !== 'live' && run.phase !== 'stopped' && !run.waitsForRetry
}

export type CardRow = CardRun & { text: string }

export type CardModel = {
  label: 'Running' | 'Finished' | 'Didn’t finish'
  /** The three newest; `more` says there were others. */
  rows: CardRow[]
  more: boolean
  /** For the strictest live need, short. */
  sentence: string | null
  /** A row waits for the next load and no run here needs the tab, so **Reload** is safe (0295). */
  reload: boolean
  /** What a screen reader hears: steps and results, never the seconds. */
  announce: string
}

export const CARD_ROW_LIMIT = 3

/** Short forms of 0262's sentences, for the card's foot. A run on the server is never on the card. */
const NEEDS_SENTENCE: Record<RunNeeds, string | null> = {
  page: 'Stay on this page until this finishes.',
  tab: 'Keep this tab open until this finishes.',
  server: null,
}

const STRICTNESS: RunNeeds[] = ['page', 'tab', 'server']

/** Said when every live run is in another tab. */
const ELSEWHERE_SENTENCE = 'Running in another tab. Keep that tab open until this finishes.'

function rowText(run: CardRun, now: number): string {
  const where = run.elsewhere && run.phase === 'live' ? ' · in another tab' : ''
  if (run.line) return `${run.line}${where}`
  if (!run.step) return ''
  const seconds = run.since === undefined ? 0 : Math.max(0, Math.floor((now - run.since) / 1000))
  return `${run.step} · ${seconds}s${where}`
}

/** Null when there's nothing to show: the card is drawn only then. */
export function cardModel(runs: CardRun[], now: number): CardModel | null {
  if (runs.length === 0) return null
  const sorted = [...runs].sort((a, b) => b.startedAt - a.startedAt)
  const rows = sorted.slice(0, CARD_ROW_LIMIT).map((run) => ({ ...run, text: rowText(run, now) }))
  const live = runs.filter((run) => run.phase === 'live')
  // A run another tab holds doesn't depend on this one.
  const here = live.filter((run) => !run.elsewhere)
  const strictest = STRICTNESS.find((needs) => here.some((run) => run.needs === needs))
  return {
    label: live.length
      ? 'Running'
      : runs.some((run) => run.phase === 'failed' || run.phase === 'stopped')
        ? 'Didn’t finish'
        : 'Finished',
    rows,
    more: sorted.length > CARD_ROW_LIMIT,
    sentence: strictest ? NEEDS_SENTENCE[strictest] : live.length ? ELSEWHERE_SENTENCE : null,
    // A reload would stop this tab's own runs that need it.
    reload:
      runs.some((run) => run.phase === 'stopped' && !run.waitsForWallet) && !here.some((run) => run.needs !== 'server'),
    announce: rows.map((row) => `${row.name}: ${row.line ?? row.step ?? ''}`).join('. '),
  }
}
