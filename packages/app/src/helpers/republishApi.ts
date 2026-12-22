import { apiResponse } from '~/helpers/permapressApi'
import type { FeedItemRunResponse } from '~/helpers/autoPublishApi'

/**
 * `/api/migrations*`: one Re-publish of a site's earlier posts (plans 2–4). The types mirror
 * the server's dicts (`migration_to_dict`, `candidate_to_dict`, `…/approval`). Every refusal
 * is a `RepublishRefusal` carrying the server's `code` and what it names beside it.
 */

export type MigrationStatus =
  | 'verifying'
  | 'discovering'
  | 'inspecting'
  | 'ready'
  | 'running'
  | 'paused'
  | 'done'
  | 'cancelled'
  | 'failed'

export type PausedReason = 'author' | 'premium_ended' | 'grant_inactive' | 'map_changed'

export type LinkBackState = 'not_checked' | 'checking' | 'passed' | 'not_found' | 'failed'

export type LinkBack = {
  state: LinkBackState
  checkedAt: string | null
  /** The pages the check read. */
  pages: string[]
  verifiedAt: string | null
  verifiedByUrl: string
  error: string
  phrase: string
  phraseExpiresAt: string | null
}

export type ExcludedReason =
  | 'paywalled'
  | 'duplicate'
  | 'outside_window'
  | 'outside_when'
  | 'access_unknown'
  | 'not_picked'
  | 'not_a_post'
  | 'unreadable'

export type MigrationCounts = {
  found: number
  inspected: number
  excluded: Partial<Record<ExcludedReason, number>>
  total: number
}

export type DiscoverySource = 'platform' | 'sitemap' | 'feed-page' | 'crawl' | 'listing' | 'pasted' | string

export type DiscoveryLogEntry = {
  source: DiscoverySource
  url?: string
  found?: number
  added?: number
  error?: string
  urls?: string[]
}

export type Selection =
  | { mode: 'all' }
  | { mode: 'window'; from: string; to: string }
  | { mode: 'manual'; picked: number[] }

/** As the server stores it: a manual selection's picks live on the candidates. */
export type StoredSelection = { mode: 'all' } | { mode: 'window'; from: string; to: string } | { mode: 'manual' }

export type SelectionCounts = { selected: number; undated: number; unknownPicked: number }

export type UnassignedAuthor = 'hold' | 'as_identity' | 'name_only'

export type Progress = {
  approved: number
  waitingTurn: number
  publishing: number
  published: number
  /** Another run sealed it first: it counts as published (UX §6). */
  alreadyPublished: number
  /** Another run holds it, unsealed. */
  waitingElsewhere: number
  waitingForYou: number
  didntPublish: number
  lastPublishedAt: string | null
  /** A feed's post waits to publish; Re-publish posts go after it. */
  feedAhead: boolean
}

export type Migration = {
  id: number
  status: MigrationStatus
  failure: string
  sourceUrl: string
  scope: string
  /** The site as the author reads it, e.g. `ghost.test` or `example.com/blog`. */
  site: string
  platform: '' | 'ghost' | 'substack' | 'wordpress'
  pipelineId: number | null
  feedUrl: string | null
  publicationSeedUid: string
  linkBack: LinkBack
  counts: MigrationCounts
  discoveryLog: DiscoveryLogEntry[]
  selection: StoredSelection | null
  selectionCounts: SelectionCounts
  unassignedAuthor: UnassignedAuthor | null
  unassignedAuthorRef: string | null
  unassignedAuthorName: string | null
  pausedReason: PausedReason | null
  pausedAt: string | null
  approvedCount: number
  approvedAt: string | null
  finishedAt: string | null
  cancelledAt: string | null
  progress: Progress
  createdAt: string | null
}

export type CandidateState = 'found' | 'inspected' | 'excluded' | 'approved' | 'queued'

export type DuplicateOf = {
  runId: number | null
  seedUid: string | null
  pipelineId: number | null
  by: 'auto-publish' | 're-publish'
}

export type Candidate = {
  id: number
  url: string
  canonicalUrl: string
  discoveredBy: DiscoverySource
  title: string
  datePublished: string | null
  authorNames: string[]
  wordEstimate: number | null
  featureImageUrl: string
  access: '' | 'public' | 'paywalled' | 'unknown'
  state: CandidateState
  excludedReason: '' | ExcludedReason
  inspectError: string
  /** A name in this post the authors list doesn't hold, under this Re-publish's rule. */
  heldName: string
  duplicateOf: DuplicateOf | null
  selected: boolean
  approvalId: number | null
  run: FeedItemRunResponse | null
}

export type Blocker = 'paused' | 'nothing_selected' | 'needs_test' | 'over_limit' | 'grant_inactive'

export type ApprovalBatch = {
  count: number
  listHash: string
  candidateIds: number[]
  canonicalUrls: string[]
  heldNames: string[]
  standInNames: string[]
  /** The text to `personal_sign`, exactly as given. */
  message: string
  /** `YYYY-MM-DDTHH:MM:SSZ`; a signature counts for 30 minutes after it. */
  issuedAt: string
  testedSinceMapChange: boolean
  limits: { perMigration: number; perWallet: number; remaining: number }
  blockers: Blocker[]
}

export type Approval = { id: number; count: number; listHash: string; createdAt: string | null }

export type TestResult = {
  run: FeedItemRunResponse
  bag: Record<string, unknown> | null
  missing: string[]
  /** The flattened item the map read. */
  rawItem: Record<string, unknown>
}

export type MigrationTest = { run: FeedItemRunResponse; candidateId: number | null; sinceMapChange: boolean }

export type Sample = { rawItem: Record<string, unknown>; candidateId: number; index: number; count: number }

export class RepublishRefusal extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly extra: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'RepublishRefusal'
  }
}

const ERROR_STATUSES = Array.from({ length: 200 }, (_, i) => 400 + i)

async function call<T>(
  token: string,
  path: string,
  init: { method?: 'GET' | 'POST' | 'PUT'; body?: unknown } = {},
): Promise<{ body: T; status: number }> {
  // Every status is read here: a refusal's body names its code and what goes with it.
  const res = await apiResponse(path, {
    token,
    method: init.method,
    body: init.body,
    pass: ERROR_STATUSES,
  })
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    parsed = null
  }
  if (res.ok) return { body: parsed as T, status: res.status }
  const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  const { error, code, ...extra } = obj
  const message =
    typeof error === 'string' && error.trim() ? error.trim() : `The Re-publish request failed (${res.status})`
  throw new RepublishRefusal(message, res.status, typeof code === 'string' && code ? code : 'error', extra)
}

const base = (id: number) => `/api/migrations/${id}`

function query(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}

export async function listMigrations(token: string, pipelineId?: number): Promise<Migration[]> {
  const { body } = await call<{ migrations: Migration[] }>(token, `/api/migrations${query({ pipelineId })}`)
  return body.migrations
}

/** 201 with the new Re-publish; a 409 names the existing one's `migrationId` in `extra`. */
export async function createMigration(
  token: string,
  body: { publicationSeedUid: string; sourceUrl: string; pipelineId?: number },
): Promise<Migration> {
  return (await call<Migration>(token, '/api/migrations', { method: 'POST', body })).body
}

export async function getMigration(token: string, id: number): Promise<Migration> {
  return (await call<Migration>(token, base(id))).body
}

export async function verifyMigration(token: string, id: number): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/verify`, { method: 'POST', body: {} })).body
}

export type CandidatesQuery = {
  state?: CandidateState
  reason?: ExcludedReason
  cursor?: string
  limit?: number
}

export async function listCandidates(
  token: string,
  id: number,
  q: CandidatesQuery = {},
): Promise<{ candidates: Candidate[]; next: string | null }> {
  const path = `${base(id)}/candidates${query({ state: q.state, reason: q.reason, limit: q.limit, cursor: q.cursor })}`
  return (await call<{ candidates: Candidate[]; next: string | null }>(token, path)).body
}

/** Every candidate, in pages of 500, newest first. */
export async function listAllCandidates(token: string, id: number): Promise<Candidate[]> {
  const all: Candidate[] = []
  let cursor: string | undefined
  for (;;) {
    const page = await listCandidates(token, id, { limit: 500, cursor })
    all.push(...page.candidates)
    if (!page.next) return all
    cursor = page.next
  }
}

/** 202 with the Re-publish; a 400 names `refused: [{ url, reason }]` in `extra`. */
export async function addSources(
  token: string,
  id: number,
  body: { listingUrls?: string[]; urls?: string[] },
): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/sources`, { method: 'POST', body })).body
}

export type SelectionBody = Selection & {
  unassignedAuthor?: UnassignedAuthor | null
  unassignedAuthorRef?: string
  unassignedAuthorName?: string
}

export async function putSelection(token: string, id: number, body: SelectionBody): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/selection`, { method: 'PUT', body })).body
}

export async function testCandidate(token: string, id: number, candidateId: number): Promise<TestResult> {
  return (await call<TestResult>(token, `${base(id)}/test`, { method: 'POST', body: { candidateId } })).body
}

export async function listTests(token: string, id: number): Promise<MigrationTest[]> {
  return (await call<{ tests: MigrationTest[] }>(token, `${base(id)}/tests`)).body.tests
}

export async function getSample(token: string, id: number, index: number): Promise<Sample> {
  return (await call<Sample>(token, `${base(id)}/sample${query({ index })}`)).body
}

export async function getApproval(token: string, id: number): Promise<ApprovalBatch> {
  return (await call<ApprovalBatch>(token, `${base(id)}/approval`)).body
}

/** 201 is a new approval; 200 is the one the server already made for this list. */
export async function approve(
  token: string,
  id: number,
  body: { expectedCount: number; listHash: string; message: string; signature: string },
): Promise<{ approval: Approval; migration: Migration; created: boolean }> {
  const { body: res, status } = await call<{ approval: Approval; migration: Migration }>(
    token,
    `${base(id)}/approve`,
    { method: 'POST', body },
  )
  return { ...res, created: status === 201 }
}

export async function pause(token: string, id: number): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/pause`, { method: 'POST', body: {} })).body
}

export async function resume(token: string, id: number): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/resume`, { method: 'POST', body: {} })).body
}

export async function cancel(token: string, id: number): Promise<Migration> {
  return (await call<Migration>(token, `${base(id)}/cancel`, { method: 'POST', body: {} })).body
}
