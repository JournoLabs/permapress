import { publicPostUrl } from '@permapress/imprint'
import type { FeedItemRunResponse } from '~/helpers/autoPublishApi'
import type { Migration } from '~/helpers/republishApi'

export function runsEmptyCopy(input: {
  pipelineEnabled: boolean
  hasPublication: boolean
  hasPublicationUid: boolean
  /** False without Premium: Run test and Turn on aren't drawn, so the copy doesn't name them (0222). */
  canWrite?: boolean
}): string {
  // On without Premium is skipped, not waiting (NOT_CHECKED_FACT).
  if (input.pipelineEnabled && input.canWrite === false) return 'No runs yet.'
  if (input.pipelineEnabled) {
    return 'Waiting for a new item. Items already in the feed when you turned this on are not published.'
  }
  if (!input.hasPublicationUid) {
    return input.hasPublication
      ? 'Runs appear after this map is saved.'
      : 'Select a publication to see recent mapped items.'
  }
  if (input.canWrite === false) return 'No runs yet.'
  return 'No runs yet. Run test against the sample, or Turn on to publish new items.'
}

/**
 * When Check now opens again (0152): the last poll plus the server's cooldown.
 * Null when it is open now.
 */
export function nextCheckAt(
  input: { lastPolledAt: string | null; checkCooldownSeconds?: number },
  now: Date = new Date(),
): Date | null {
  if (!input.lastPolledAt || !input.checkCooldownSeconds) return null
  const next = new Date(new Date(input.lastPolledAt).getTime() + input.checkCooldownSeconds * 1000)
  return next > now ? next : null
}

export function checkAgainFact(next: Date): string {
  return `You can check again at ${next.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
}

export type RunRowKind = 'active' | 'queued' | 'published' | 'failed' | 'held' | 'skipped' | 'tested'

export type RunRowState = {
  kind: RunRowKind
  /** Leads the meta line; the word carries the state, never colour alone (principle 10). */
  label: string
  detail: string | null
  /**
   * Try again is offered only when the server can do it: held or failed, while on, or for a
   * Re-publish's run while the Re-publish isn't paused or cancelled, whatever Auto-publish is (0320).
   * Never for a run support has to check.
   */
  canRetry: boolean
  /** Said instead of Try again when what the run answers to is off, paused or cancelled, or support has to check it. */
  retryFact: string | null
  /** Held for a name nobody assigned (0184): the right column is Assign, not Try again. */
  heldAuthor: string | null
  /** Queued and not started: Cancel takes it out of the queue (0248). */
  canCancel: boolean
  /** Over the title: *From the Re-publish* for a run a Re-publish made (plan 4). */
  eyebrow: string | null
}

/** A queued run's place in this feed's line: 1-based, of how many are queued (0248). */
export type QueuePlace = { index: number; total: number }

/**
 * Each queued run's place among this feed's queued runs, in the order they joined the queue.
 * Other feeds' runs may sit between them on the server's one queue.
 */
export function queuePlaces(
  runs: readonly { id: number; status: string; queuedAt?: string | null }[],
): Map<number, QueuePlace> {
  const queued = runs
    .filter((run) => run.status === 'awaiting_signer')
    .sort((a, b) => (a.queuedAt ?? '').localeCompare(b.queuedAt ?? '') || a.id - b.id)
  return new Map(queued.map((run, i) => [run.id, { index: i + 1, total: queued.length }]))
}

const IN_FLIGHT_STATUSES = new Set(['detected', 'mapped', 'awaiting_signer', 'publishing'])
// The server's publish timeout plus its grace, at their defaults. The server still decides.
const IN_FLIGHT_MS = 420_000

/** Whether a run holds up Delete: `has_run_in_flight` in permapress-api (0158, 0263). */
export function isRunInFlight(
  run: {
    status: string
    createdAt: string
    queuedAt?: string | null
    publishingAt?: string | null
  },
  now = Date.now(),
): boolean {
  if (!IN_FLIGHT_STATUSES.has(run.status)) return false
  const moved = Math.max(
    ...[run.createdAt, run.queuedAt, run.publishingAt].map((at) => (at ? Date.parse(at) : 0)),
  )
  return now - moved < IN_FLIGHT_MS
}

type RunRowInput = Pick<
  FeedItemRunResponse,
  'status' | 'error' | 'heldAuthor' | 'newStandIns' | 'migrationId' | 'needsCheck'
>

/** A run that published stand-ins says so (0251). */
export function newStandInsFact(names: string[] | undefined): string | null {
  if (!names?.length) return null
  return names.length === 1
    ? `by ${names[0]}, a new kept byline`
    : `by ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}, new kept bylines`
}

/** How one run reads in Runs (0153, 0248). */
export function runRowState(
  run: RunRowInput,
  pipelineEnabled: boolean,
  context: Parameters<typeof baseRunRowState>[2] = {},
): RunRowState {
  return { ...baseRunRowState(run, pipelineEnabled, context), eyebrow: run.migrationId != null ? 'From the Re-publish' : null }
}

/** What a Re-publish's run answers to instead of its pipeline (0320). */
export type RunRepublish = Pick<Migration, 'status' | 'unassignedAuthor'>

type Gate = {
  canRetry: boolean
  retryFact: string | null
  /** The fact for a name nobody assigned. */
  heldFact: string | null
  /** It can't publish again, so there's nobody to assign. */
  over?: boolean
}

/** Whether the server would take Try again: `retry_run` in permapress-api. */
function retryGate(run: RunRowInput, enabled: boolean, republish: RunRepublish | null | undefined): Gate {
  // First, as on the server: turning on or resuming wouldn't open it.
  if (run.needsCheck) {
    const fact = 'Support needs to check this before it can be tried again.'
    return { canRetry: false, retryFact: fact, heldFact: fact, over: true }
  }
  if (run.migrationId == null) {
    if (enabled) return { canRetry: true, retryFact: null, heldFact: null }
    return { canRetry: false, retryFact: 'Turn on to try again.', heldFact: 'Turn on to publish it.' }
  }
  if (republish?.status === 'paused') {
    return { canRetry: false, retryFact: 'Resume to try again.', heldFact: 'Resume to try again.' }
  }
  if (republish?.status === 'cancelled') {
    return { canRetry: false, retryFact: 'This Re-publish was cancelled.', heldFact: null, over: true }
  }
  // Not read yet, or not this session's to read: no retry, and no reason to give.
  return { canRetry: Boolean(republish), retryFact: null, heldFact: null }
}

const NEEDS_YOU = new Set(['held', 'failed'])

/**
 * Items (0299) and the Re-publish's runs: *Needs you* is every held or failed run, the
 * Re-publish's included, oldest first, so the author has one place to look; *All items* stays
 * the feed's. A Re-publish's runs are listed on its own tab.
 */
export function itemsRuns<T extends { id: number; status: string; createdAt: string; migrationId?: number | null }>(
  runs: readonly T[],
): { needsYou: T[]; allItems: T[] } {
  const needsYou = runs
    .filter((r) => NEEDS_YOU.has(r.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
  return { needsYou, allItems: runs.filter((r) => r.migrationId == null) }
}

function baseRunRowState(
  run: RunRowInput,
  pipelineEnabled: boolean,
  context: {
    queuePlace?: QueuePlace
    /** The held name has an entry now: the row offers Try again, not Assign (0248). */
    isAssigned?: (name: string) => boolean
    /** `holdsForAssign` of the saved 0184 sentence. When false, an author-held row offers Try again too. */
    holding?: boolean
    /** The Re-publish that made the run. Its own rule for the name comes before `holding`. */
    republish?: RunRepublish | null
  } = {},
): Omit<RunRowState, 'eyebrow'> {
  const detail = run.error?.trim() || null
  const gate = retryGate(run, pipelineEnabled, context.republish)
  const ownRule = run.migrationId != null ? context.republish?.unassignedAuthor : null
  const holding = ownRule ? ownRule === 'hold' : context.holding !== false
  const plain = { canRetry: false, retryFact: null, heldAuthor: null, canCancel: false }
  const retryable = (
    kind: 'failed' | 'held',
    label: string,
    retryDetail: string | null = detail,
  ): Omit<RunRowState, 'eyebrow'> => ({
    kind,
    label,
    detail: retryDetail,
    canRetry: gate.canRetry,
    retryFact: gate.retryFact,
    heldAuthor: null,
    canCancel: false,
  })
  switch (run.status) {
    case 'detected':
    case 'mapped':
      // The server says why it waits: the feed's site can't be read yet (0347).
      return { kind: 'active', label: 'Preparing…', detail, ...plain }
    case 'awaiting_signer': {
      const place = context.queuePlace
      return {
        kind: 'queued',
        label: 'Queued',
        detail: place ? `${place.index} of ${place.total} in this feed` : null,
        ...plain,
        canCancel: true,
      }
    }
    case 'publishing':
      return { kind: 'active', label: 'Publishing…', detail: null, ...plain }
    case 'sealed':
      return { kind: 'published', label: 'Published', detail: newStandInsFact(run.newStandIns), ...plain }
    case 'failed':
      return retryable('failed', 'Failed')
    case 'held': {
      const heldAuthor = run.heldAuthor?.trim()
      if (!heldAuthor || gate.over) return retryable('held', 'Held')
      // Assigning releases nothing; the author asks for the item with Try again (0248).
      if (context.isAssigned?.(heldAuthor)) {
        return retryable('held', 'Held', `${heldAuthor} is assigned now.`)
      }
      if (!holding) return retryable('held', 'Held')
      // Assign still writes the entry while paused; the item waits for Turn on (0184).
      return {
        kind: 'held',
        label: 'Held',
        detail,
        canRetry: false,
        retryFact: gate.heldFact,
        heldAuthor,
        canCancel: false,
      }
    }
    case 'skipped':
      return { kind: 'skipped', label: 'Skipped', detail, ...plain }
    case 'Tested':
      return { kind: 'tested', label: 'Test', detail: detail ?? 'Not published.', ...plain }
    default:
      return { kind: 'skipped', label: run.status, detail, ...plain }
  }
}

/**
 * The live page for a published run (0182), or null: still working, failed, unpublished since,
 * or no host. The run knows the post's uid and title but not who attested its title, so it
 * links `/posts/{slug}-{trunc}` and lets the host 301 to the canonical home (0135). The trunc
 * finds the post even when the map wrote a slug other than the title's (0083).
 */
export function runPageUrl(
  run: { status: string; seedUid: string | null; itemTitle: string },
  hostOrigin: string | null,
  revoked = false,
): string | null {
  if (run.status !== 'sealed' || !run.seedUid || revoked) return null
  return publicPostUrl({ seedUid: run.seedUid, data: { title: run.itemTitle } }, null, hostOrigin)
}
