import type { PipelineLink } from '~/helpers/feedLinkApi'
import type { MigrationStatus, PausedReason } from '~/helpers/republishApi'
import type { MappingDocument } from '@seedprotocol/mapping'
import type { LookupEntry } from '~/helpers/feedMapLookup'
import type { UnassignedAuthorMode } from '~/helpers/unassignedAuthor'
import type { TestAnswerKind } from '~/helpers/testAnswer'
import { apiFetch, apiResponse } from '~/helpers/permapressApi'
import type { PublishWhen } from '~/helpers/feedMapWhen'

export type { MappingDocument }

export type FeedPipelineResponse = {
  id: number
  publicationSeedUid: string
  /** Null for a Re-publish's pipeline on a site with no feed. */
  feedUrl: string | null
  mappingDocument: MappingDocument
  publishWhen?: PublishWhen
  enabled: boolean
  connectedAt: string | null
  lastPolledAt: string | null
  lastError: string | null
  /** Beat's poll interval as scheduled on the server; null when polling isn't scheduled. */
  pollIntervalMinutes?: number | null
  /** Check now may run at most this often; scheduled polls count too (0152). */
  checkCooldownSeconds?: number
  /** What a name with no authors entry does (0184). Absent on older servers: hold. */
  unassignedAuthor?: UnassignedAuthorMode
  unassignedAuthorRef?: string | null
  unassignedAuthorName?: string | null
  /** Runs waiting for the author to say who wrote them (0138: counts what waits on you). */
  heldAuthorCount?: number
  /** The publication name the app last saved with it, for the server's emails (0222). */
  publicationName?: string | null
  /**
   * Why the server turned it off: `premium_ended` when the subscription ended (0222),
   * `key_exposed` when PermaPress stopped using the owner's key (0313). Turn on clears it.
   */
  offReason?: 'premium_ended' | 'key_exposed' | null
  turnedOffAt?: string | null
  /** When PermaPress support last changed it (0219); null if support never has. */
  supportChangedAt?: string | null
  /** The newest Re-publish on it that isn't done, cancelled or failed; null when none. */
  republish?: { id: number; status: MigrationStatus; pausedReason: PausedReason | null } | null
  /** Its site's link back (0345). Null where the server doesn't ask for one; absent on older servers. */
  link?: PipelineLink | null
}

export type FeedPipelineWriteBody = {
  feedUrl: string
  mappingDocument: MappingDocument
  publishWhen?: PublishWhen
  unassignedAuthor?: UnassignedAuthorMode
  unassignedAuthorRef?: string
  unassignedAuthorName?: string
  /** The selected publication's current name (0222). Absent keeps the stored name; null clears it. */
  publicationName?: string | null
  /** Where new posts go. Absent keeps the stored one; posts already published stay where they are. */
  publicationSeedUid?: string
  enabled: boolean
}

export type FeedItemRunResponse = {
  id: number
  itemKey: string
  itemTitle: string
  status: string
  error: string | null
  seedUid: string | null
  /** The name a held run waits on (0184). */
  heldAuthor?: string | null
  /** Names this run published a stand-in for, or on a test would (0251). */
  newStandIns?: string[]
  createdAt: string
  /** When the run joined the one-at-a-time publish queue: its place in line (0248). */
  queuedAt?: string | null
  /** When the publish worker claimed the run (0263). */
  publishingAt?: string | null
  /** Something landed that the server can't match to the item: no retry until staff settle it. */
  needsCheck?: boolean
  /** The Re-publish this run publishes a post of; null for a feed's run. */
  migrationId?: number | null
}

export type FeedPreviewResponse = {
  xml: string
  channelTitle: string | null
}

export type FeedResolveResponse = {
  class: 'html' | 'image' | 'audio' | 'video' | 'unknown'
  contentType: string
  extractHtml?: string
  mediaProxyUrl?: string
  durationSec?: number
  width?: number
  height?: number
  error?: string
}

export type FeedAutomationGrantResponse = {
  walletAddress?: string
  managedAddress?: string
  sessionKeyAddress?: string
  authorizationUid?: string | null
  /** The Seed executor the session key was enrolled for; null for grants made before it was recorded. */
  executorAddress?: string | null
  expiresAt?: string | null
  status: string
  needsEnroll: boolean
}

const pipelinePath = (pipelineId: number, rest = '') =>
  `/api/auto-publish/pipelines/${encodeURIComponent(String(pipelineId))}${rest}`

export async function fetchFeedPipelines(token: string): Promise<FeedPipelineResponse[]> {
  const data = await apiFetch<{ pipelines: FeedPipelineResponse[] }>('/api/auto-publish/pipelines', {
    token,
  })
  return data.pipelines
}

export async function fetchFeedPipeline(
  token: string,
  pipelineId: number,
): Promise<FeedPipelineResponse | null> {
  const res = await apiResponse(pipelinePath(pipelineId), { token, pass: [404] })
  if (res.status === 404) return null
  return res.json() as Promise<FeedPipelineResponse>
}

/** The owner's alone (0219). Already gone is what the author asked for, so a 404 is done. */
export async function deleteFeedPipeline(token: string, pipelineId: number): Promise<void> {
  await apiResponse(pipelinePath(pipelineId), {
    token,
    method: 'DELETE',
    pass: [404],
    what: 'Delete',
  })
}

/**
 * A pipeline write body with `publicationName` trimmed (0222). A blank name is dropped, so the
 * server keeps the one it has; null clears it.
 */
export function feedPipelineWriteBody<T extends { publicationName?: string | null }>(body: T): T {
  if (body.publicationName === null) return body
  const { publicationName, ...rest } = body
  const name = publicationName?.trim()
  return (name ? { ...rest, publicationName: name } : rest) as T
}

/**
 * Create names the draft as `createKey`, so a repeat after a lost response finds the pipeline the
 * first try made: the server answers 200 and writes nothing. This try's body may differ, so it
 * follows as a PUT, where 0149's baseline rules apply. `keepEnabled` is support's: support creates
 * off (0219), so its repeat must not turn the pipeline on or off.
 */
export async function createFeedPipeline(
  token: string,
  publicationSeedUid: string,
  createKey: string,
  body: FeedPipelineWriteBody,
  { keepEnabled = false }: { keepEnabled?: boolean } = {},
): Promise<FeedPipelineResponse> {
  const write = { publicationSeedUid, ...feedPipelineWriteBody(body) }
  const res = await apiResponse('/api/auto-publish/pipelines', {
    token,
    body: { ...write, createKey },
  })
  const pipeline = (await res.json()) as FeedPipelineResponse
  if (res.status !== 200) return pipeline
  return apiFetch(pipelinePath(pipeline.id), {
    token,
    method: 'PUT',
    body: keepEnabled ? { ...write, enabled: pipeline.enabled } : write,
  })
}

export function upsertFeedPipeline(
  token: string,
  pipelineId: number,
  body: FeedPipelineWriteBody,
): Promise<FeedPipelineResponse> {
  return apiFetch(pipelinePath(pipelineId), {
    token,
    method: 'PUT',
    body: feedPipelineWriteBody(body),
  })
}

export function parseFeedPipelineId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null
  const value = Number(raw)
  return value > 0 ? value : null
}

export function isLegacyPublicationSeedRoute(raw: string | undefined): boolean {
  return Boolean(raw && raw.startsWith('0x') && raw.length > 10)
}

export function previewFeed(token: string, feedUrl: string): Promise<FeedPreviewResponse> {
  return apiFetch('/api/auto-publish/preview', { token, body: { feedUrl } })
}

export function resolveFeedUrl(token: string, url: string): Promise<FeedResolveResponse> {
  return apiFetch('/api/auto-publish/resolve', { token, body: { url } })
}

export async function fetchFeedRuns(
  token: string,
  pipelineId: number,
): Promise<FeedItemRunResponse[]> {
  const data = await apiFetch<{ runs: FeedItemRunResponse[] }>(pipelinePath(pipelineId, '/runs'), {
    token,
  })
  return data.runs
}

export type FeedPipelineTestResponse = {
  run?: FeedItemRunResponse
  bag?: Record<string, unknown>
  skipped?: boolean
  /** Required targets the bag would publish empty; non-empty means ingest would hold the item. */
  missing?: string[]
  local?: boolean
  message?: string
}

/**
 * Dry-run the pipeline for a sample item. Must not seal (0118).
 */
export function testFeedPipeline(
  token: string,
  pipelineId: number,
  body?: { itemIndex?: number; feedUrl?: string },
): Promise<FeedPipelineTestResponse> {
  return apiFetch(pipelinePath(pipelineId, '/test'), { token, body: body ?? {} })
}

/** One item's answer in a Run test over several. */
export type FeedItemTestResponse = {
  outcome: TestAnswerKind
  /** The held or failure sentence; null for `publish` and `skip`. */
  reason: string | null
  /** The property behind a hold. */
  field: 'authors' | 'title' | 'slug' | 'html' | null
  /** For a skip, the indexes of the When conditions the item didn't meet. */
  unmet: number[] | null
  heldAuthor: string | null
  /** Names it would publish a stand-in for first (0251). Absent on older servers. */
  newStandIns?: string[]
  /** The mapped post, with each file's address in place of its bytes. */
  bag: Record<string, unknown> | null
  missing: string[]
}

/**
 * Dry-run one item with the saved settings. Requests that share a `testId` read one copy of the
 * feed, and none writes a run. The item is found by its guid, id or link; `itemIndex` settles a tie.
 */
export function testFeedItem(
  token: string,
  pipelineId: number,
  body: { testId: string; item: { guid?: string; id?: string; link?: string }; itemIndex: number },
): Promise<FeedItemTestResponse> {
  return apiFetch(pipelinePath(pipelineId, '/test'), { token, body })
}

/**
 * Write the authors lookup entries alone (0185). Not a map edit: it never pauses, and it
 * releases nothing: held runs wait until the author asks (0248).
 */
export function putFeedAuthors(
  token: string,
  pipelineId: number,
  entries: LookupEntry[],
): Promise<{ pipeline: FeedPipelineResponse }> {
  return apiFetch(pipelinePath(pipelineId, '/authors'), { token, method: 'PUT', body: { entries } })
}

/**
 * Publish all {n} (0248): try again every run held for this name that the map can now publish.
 * They join the server's queue oldest first and publish one at a time.
 */
export async function releaseHeldAuthor(
  token: string,
  pipelineId: number,
  heldAuthor: string,
): Promise<FeedItemRunResponse[]> {
  const body = await apiFetch<{ runs: FeedItemRunResponse[] }>(pipelinePath(pipelineId, '/release'), {
    token,
    body: { heldAuthor },
  })
  return body.runs
}

/** Cancel (0248): take a queued run out of the queue before it starts; it goes back to Held. */
export async function cancelFeedRun(
  token: string,
  pipelineId: number,
  runId: number,
): Promise<FeedItemRunResponse> {
  const body = await apiFetch<{ run: FeedItemRunResponse }>(
    pipelinePath(pipelineId, `/runs/${encodeURIComponent(String(runId))}/cancel`),
    { token, method: 'POST' },
  )
  return body.run
}

/** Try again (0147): re-map a held or failed run with the current map; keeps its key. */
export async function retryFeedRun(
  token: string,
  pipelineId: number,
  runId: number,
): Promise<FeedItemRunResponse> {
  const body = await apiFetch<{ run: FeedItemRunResponse }>(
    pipelinePath(pipelineId, `/runs/${encodeURIComponent(String(runId))}/retry`),
    { token, method: 'POST' },
  )
  return body.run
}

export type FeedPipelineCheckResult =
  | { kind: 'checked'; pipeline: FeedPipelineResponse; created: number }
  | { kind: 'too_soon'; nextCheckAt: string }

/** Check now (0152): poll the feed immediately. The server allows one per cooldown. */
export async function checkFeedPipeline(
  token: string,
  pipelineId: number,
): Promise<FeedPipelineCheckResult> {
  const res = await apiResponse(pipelinePath(pipelineId, '/check'), {
    token,
    method: 'POST',
    pass: [429],
  })
  if (res.status === 429) {
    const body = (await res.json().catch(() => ({}))) as { nextCheckAt?: string }
    return { kind: 'too_soon', nextCheckAt: body.nextCheckAt ?? new Date().toISOString() }
  }
  const body = (await res.json()) as { pipeline: FeedPipelineResponse; created: number }
  return { kind: 'checked', ...body }
}

export function fetchAutomationGrant(token: string): Promise<FeedAutomationGrantResponse> {
  return apiFetch('/api/auto-publish/automation', { token })
}

/**
 * `executorAddress` is the Seed executor the session key will be approved for. Django keeps an
 * active grant only if it was enrolled for the same one, and otherwise rotates it for re-enroll.
 */
export function prepareAutomationGrant(
  token: string,
  managedAddress: string,
  executorAddress?: string,
): Promise<FeedAutomationGrantResponse> {
  return apiFetch('/api/auto-publish/automation/prepare', {
    token,
    body: { managedAddress, ...(executorAddress ? { executorAddress } : {}) },
  })
}

export function confirmAutomationGrant(
  token: string,
  body: { sessionKeyAddress: string; authorizationUid: string },
): Promise<FeedAutomationGrantResponse> {
  return apiFetch('/api/auto-publish/automation/confirm', { token, body })
}

export function revokeAutomationGrantLocal(
  token: string,
  body?: { disablePipelines?: boolean },
): Promise<FeedAutomationGrantResponse> {
  return apiFetch('/api/auto-publish/automation/revoke', {
    token,
    body: body ?? { disablePipelines: true },
  })
}

/** A key PermaPress no longer uses that is still on the owner's account (0301). */
export type KeyToRemove = {
  id: number
  managedAddress: string
  sessionKeyAddress: string
  /** Null when the key was installed but never authorized. */
  authorizationUid: string | null
  expiresAt: string | null
  /** False when the server couldn't read the chain, so the key may already be gone. */
  checked: boolean
}

export async function fetchKeysToRemove(token: string): Promise<KeyToRemove[]> {
  const data = await apiFetch<{ keys: KeyToRemove[] }>('/api/auto-publish/keys-to-remove', { token })
  return data.keys
}

/** The server reads the chain and closes the record when the key is gone. 503 when it can't read. */
export function checkKeyToRemove(token: string, id: number): Promise<{ closed: boolean }> {
  return apiFetch(`/api/auto-publish/keys-to-remove/${encodeURIComponent(String(id))}/check`, {
    token,
    method: 'POST',
  })
}
