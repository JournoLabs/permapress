import { shortenHex, type CanonicalHome } from '@permapress/imprint'
import type { FeedItemRunResponse } from '~/helpers/autoPublishApi'
import { runPageUrl } from '~/helpers/feedRunRows'
import { testAnswer } from '~/helpers/testAnswer'
import {
  RepublishRefusal,
  type ApprovalBatch,
  type Blocker,
  type Candidate,
  type ExcludedReason,
  type Migration,
  type MigrationCounts,
  type MigrationTest,
  type Progress,
} from '~/helpers/republishApi'

/**
 * What the Re-publish tab prints (the UX's steps 1–6), computed from the server's Re-publish so
 * the components only draw it. Every count here is one the server returned.
 */

export type TabMode = 'start' | 'steps' | 'progress'

export function tabMode(m: Migration | null): TabMode {
  // Cancelled with nothing approved: no posts to report on, and its steps lead nowhere.
  if (!m || (m.status === 'cancelled' && m.approvedCount === 0)) return 'start'
  return m.approvedCount > 0 ? 'progress' : 'steps'
}

/** It hasn't ended: it can be cancelled, and its Auto-publish can't be deleted (0341). */
export const isUnfinished = (m: Pick<Migration, 'status'>) =>
  m.status !== 'done' && m.status !== 'cancelled' && m.status !== 'failed'

/**
 * Whether a Re-publish blocks deleting its Auto-publish (0341). `republish` is the pipeline's
 * unfinished one as the pipeline was last read; `migrations` are the page's own reads, which know
 * first that one was started or cancelled there.
 */
export function republishBlocksDelete(
  republish: { id: number } | null | undefined,
  migrations: Pick<Migration, 'id' | 'status'>[] = [],
): boolean {
  if (migrations.some(isUnfinished)) return true
  return republish != null && !migrations.some((m) => m.id === republish.id)
}

export function tabLabel(m: Pick<Migration, 'status'> | null | undefined): string {
  if (m?.status === 'running') return 'Re-publish · Publishing'
  if (m?.status === 'paused') return 'Re-publish · Paused'
  return 'Re-publish'
}

const PLATFORM: Record<Migration['platform'], string> = {
  '': '',
  ghost: 'Ghost',
  substack: 'Substack',
  wordpress: 'WordPress',
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** Reasons that are not posts at all; the rest are posts PermaPress won't publish. */
const NOT_POSTS: ExcludedReason[] = ['not_a_post', 'unreadable']
const NOT_PUBLIC: ExcludedReason[] = ['paywalled', 'access_unknown', 'duplicate', 'outside_when']

function sum(excluded: MigrationCounts['excluded'], reasons: ExcludedReason[]): number {
  return reasons.reduce((n, r) => n + (excluded[r] ?? 0), 0)
}

/** Posts found, and of them the public ones PermaPress can publish (UX §2: *214 posts · 205 public*). */
export function postCounts(counts: MigrationCounts): { posts: number; public: number; read: number } {
  const read = counts.total - counts.found
  const posts = read - sum(counts.excluded, NOT_POSTS)
  return { posts, public: posts - sum(counts.excluded, NOT_PUBLIC), read }
}

export const isLinked = (m: Migration) => m.linkBack.state === 'passed'

/** Inspect is over: the list is the one to choose from. */
export const isInspected = (m: Migration) =>
  m.status !== 'verifying' && m.status !== 'discovering' && m.status !== 'inspecting' && m.status !== 'failed'

const testWorked = (t: MigrationTest) => testAnswer(t).kind !== 'fail'

export type StepKey = 'site' | 'found' | 'which' | 'test' | 'publish'
export type StepSummary = { fact: string; open: boolean }

export function stepSummaries(m: Migration, tests: MigrationTest[]): Record<StepKey, StepSummary> {
  const linked = isLinked(m)
  const inspected = isInspected(m)
  const { posts, public: pub, read } = postCounts(m.counts)

  const site = [m.site, PLATFORM[m.platform], linked ? 'linked' : 'not linked yet'].filter(Boolean).join(' · ')

  let found = ''
  if (m.status === 'discovering') found = `${m.counts.total} found`
  else if (m.status === 'inspecting') found = `Reading ${read} of ${m.counts.total}`
  else if (inspected) found = `${plural(posts, 'post')} · ${pub} public`

  const selected = m.selectionCounts.selected
  let which = ''
  if (inspected && m.selection) {
    which =
      m.selection.mode === 'window'
        ? `${plural(selected, 'post')} from ${m.selection.from.slice(0, 4)} to ${m.selection.to.slice(0, 4)}`
        : plural(selected, 'post')
  }

  const current = tests.filter((t) => t.sinceMapChange)
  const failed = current.filter((t) => !testWorked(t)).length
  const test = current.length
    ? [`Tested ${current.length}`, failed ? `${failed} didn't work` : ''].filter(Boolean).join(' · ')
    : ''

  return {
    site: { fact: site, open: true },
    found: { fact: found, open: linked },
    which: { fact: which, open: inspected },
    test: { fact: test, open: inspected && pub > 0 },
    publish: { fact: '', open: inspected && selected > 0 && current.length > 0 },
  }
}

export type ExcludedGroup = { reason: ExcludedReason; count: number; label: string; sentence: string | null }

/** The UX's six groups in its order. A null sentence is said per row (the duplicate, the read error). */
export function excludedGroups(excluded: MigrationCounts['excluded'], publicationName: string): ExcludedGroup[] {
  const groups: Omit<ExcludedGroup, 'count'>[] = [
    {
      reason: 'paywalled',
      label: 'not public',
      sentence:
        'For paying or signed-in readers. PermaPress publishes only public posts for now: everything it publishes, anyone can read.',
    },
    {
      reason: 'access_unknown',
      label: 'looked cut short',
      sentence:
        "The page was much shorter than its reading time, or ended at a subscribe prompt. It may be a preview of a members' post, so it's left out. If you know it's public, look at it and tick it.",
    },
    { reason: 'duplicate', label: `already on ${publicationName}`, sentence: null },
    {
      reason: 'outside_when',
      label: 'Which items would skip it',
      sentence: "This Auto-publish's Which items rule skips it.",
    },
    { reason: 'not_a_post', label: "pages that aren't posts", sentence: 'About pages, tag pages and other pages that list posts.' },
    { reason: 'unreadable', label: "couldn't be read", sentence: null },
  ]
  return groups.map((g) => ({ ...g, count: excluded[g.reason] ?? 0 })).filter((g) => g.count > 0)
}

// Dates print in the author's own zone: the tab is theirs, not a public page (0174 binds those).
const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const dayYearFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

export const formatTime = (iso: string) => timeFmt.format(new Date(iso)).replace(' AM', ' am').replace(' PM', ' pm')
export const formatDay = (iso: string) => dayFmt.format(new Date(iso))
export const formatDayYear = (iso: string) => dayYearFmt.format(new Date(iso))
export const formatDayTime = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** *34 of 88*: what another run sealed first counts as published (UX §6). */
export const publishedCount = (p: Progress) => p.published + p.alreadyPublished
const approvedOf = (m: Migration) => m.progress.approved || m.approvedCount

export function statusLine(
  m: Migration,
  now: Date,
  opts: { publishingTitle?: string } = {},
): { line: string; second?: string } {
  const p = m.progress
  const published = publishedCount(p)
  const approved = approvedOf(m)
  const of = `${published} of ${approved} published`

  if (m.status === 'running') {
    let line = `Publishing · ${of}`
    if (p.lastPublishedAt) {
      const at = new Date(p.lastPublishedAt)
      line += ` · last published ${sameDay(at, now) ? formatTime(p.lastPublishedAt) : formatDayTime(p.lastPublishedAt)}`
    }
    return p.feedAhead
      ? { line, second: 'New posts from your feeds publish first, so this slows while they do.' }
      : { line }
  }

  if (m.status === 'paused') {
    if (m.pausedReason === 'author' || m.pausedReason === null) {
      if (p.publishing > 0) {
        return {
          line: opts.publishingTitle
            ? `Pausing · finishing "${opts.publishingTitle}"`
            : "Pausing · finishing the post that's publishing",
        }
      }
      return { line: `Paused · ${of}. Nothing else publishes until you resume.` }
    }
    if (m.pausedReason === 'premium_ended') {
      const when = m.pausedAt ? ` ${formatDay(m.pausedAt)}` : ''
      return { line: `Paused${when}: Premium ended. Nothing else publishes until it's back and you resume.` }
    }
    if (m.pausedReason === 'grant_inactive') {
      return { line: "Paused: the Auto-publish key isn't active. Set it up again, then resume." }
    }
    return { line: 'Paused: the map changed. Test a post with the new map, then resume.' }
  }

  if (m.status === 'done') {
    const parts = [
      m.finishedAt ? `Finished ${formatDayTime(m.finishedAt)}` : 'Finished',
      `${published} published${p.alreadyPublished ? ` (${p.alreadyPublished} by Auto-publish)` : ''}`,
    ]
    if (p.didntPublish) parts.push(`${p.didntPublish} didn't publish`)
    return { line: parts.join(' · ') }
  }

  if (m.status === 'cancelled') {
    const left = Math.max(0, approved - published)
    const head = m.cancelledAt ? `Cancelled ${formatDayTime(m.cancelledAt)}` : 'Cancelled'
    if (!approved) return { line: `${head}. Nothing was published.` }
    const tail = left ? ` ${left} ${left === 1 ? "wasn't" : "weren't"} published.` : ''
    return { line: `${head} · ${of}.${tail}` }
  }

  if (m.status === 'failed') return { line: `Couldn't read ${m.site}: ${m.failure || 'the server stopped.'}` }
  return { line: of }
}

export function progressCells(p: Progress): { label: string; count: number }[] {
  return [
    { label: 'Published', count: publishedCount(p) },
    { label: 'Waiting its turn', count: p.waitingTurn + p.waitingElsewhere },
    { label: 'Waiting for you', count: p.waitingForYou },
    { label: "Didn't publish", count: p.didntPublish },
  ]
}

export type Outcome = {
  label: 'Published' | 'Publishing…' | 'Waiting its turn' | 'Waiting for you' | "Didn't publish" | 'Already published' | 'Unpublished'
  /** Only a published post is a record anyone can check: only it is seal blue (0100). */
  tone: 'seal' | 'ink' | 'muted'
  sentence?: string
  /** The sealed seed the row's View page ↗ opens; the component builds the link. */
  seedUid?: string
}

/** A Re-publish post's outcome on All posts; null for a post that isn't approved. */
export function candidateOutcome(c: Candidate, publicationName: string): Outcome | null {
  const run = c.run
  if (run) {
    switch (run.status) {
      case 'sealed':
        return {
          label: 'Published',
          tone: 'seal',
          sentence: `Live on ${publicationName}`,
          seedUid: run.seedUid ?? undefined,
        }
      case 'held':
        return { label: 'Waiting for you', tone: 'ink', sentence: run.error || undefined }
      case 'failed':
      case 'skipped':
        return { label: "Didn't publish", tone: 'ink', sentence: run.error || undefined }
      case 'detected':
      case 'mapped':
      case 'awaiting_signer':
      case 'publishing':
        return { label: 'Publishing…', tone: 'ink' }
    }
  }
  if (c.approvalId == null) return null
  if (c.duplicateOf) {
    if (c.duplicateOf.seedUid) {
      return {
        label: 'Already published',
        tone: 'muted',
        sentence: c.duplicateOf.by === 'auto-publish' ? 'by Auto-publish' : 'by an earlier Re-publish',
        seedUid: c.duplicateOf.seedUid,
      }
    }
    return { label: 'Waiting its turn', tone: 'muted' }
  }
  if (c.state === 'approved' || c.state === 'queued') return { label: 'Waiting its turn', tone: 'muted' }
  return null
}

export type PostRow = {
  c: Candidate
  outcome: Outcome
  /** It was published, by this Re-publish or another run, whether or not it is still up. */
  published: boolean
  pageUrl: string | null
}

/**
 * All posts: each approved post with its outcome and, while it is up, its page. An unpublished post
 * has no page (0081) and no seal. `revoked` is when each seed was unpublished, in unix seconds.
 */
export function postRows(
  candidates: Candidate[],
  publicationName: string,
  hostOrigin: string | null,
  revoked: ReadonlyMap<string, number>,
): PostRow[] {
  return candidates.flatMap((c) => {
    const outcome = candidateOutcome(c, publicationName)
    if (!outcome) return []
    const seedUid = outcome.seedUid ?? null
    const revokedAt = seedUid ? revoked.get(seedUid) : undefined
    // An *Already published* post has no run of its own: the one that sealed it stands in.
    const run = c.run ?? { status: seedUid ? 'sealed' : '', seedUid, itemTitle: c.title }
    return [
      {
        c,
        outcome:
          revokedAt == null
            ? outcome
            : { label: 'Unpublished', tone: 'muted', sentence: formatDayYear(new Date(revokedAt * 1000).toISOString()) },
        published: outcome.label === 'Published' || outcome.label === 'Already published',
        pageUrl: runPageUrl(run, hostOrigin, revokedAt != null),
      },
    ]
  })
}

export type TestSuggestion = { label: string; detail: string; candidate: Candidate }

const time = (c: Candidate) => (c.datePublished ? Date.parse(c.datePublished) : NaN)

/**
 * Test's suggestions (UX §4): the oldest, the newest, the longest, one with no date, then one per
 * name the authors list doesn't hold. Up to five, none already tested since the map changed.
 */
export function testSuggestions(candidates: Candidate[], tests: MigrationTest[]): TestSuggestion[] {
  const tested = new Set(tests.filter((t) => t.sinceMapChange).map((t) => t.candidateId))
  const pool = candidates.filter((c) => c.state !== 'excluded' && c.state !== 'found' && !tested.has(c.id))
  const used = new Set<number>()
  const picks: TestSuggestion[] = []
  const take = (label: string, c: Candidate | undefined, detail = '') => {
    if (!c || used.has(c.id) || picks.length >= 5) return
    used.add(c.id)
    picks.push({ label, detail, candidate: c })
  }
  const dated = pool.filter((c) => !Number.isNaN(time(c)))
  const byDate = [...dated].sort((a, b) => time(a) - time(b) || a.id - b.id)
  const free = (list: Candidate[]) => list.find((c) => !used.has(c.id))

  const oldest = free(byDate)
  take('The oldest', oldest, oldest?.datePublished ? formatDayYear(oldest.datePublished) : '')
  const newest = free([...byDate].reverse())
  take('The newest', newest, newest?.datePublished ? formatDayYear(newest.datePublished) : '')
  const longest = free(
    [...pool].filter((c) => (c.wordEstimate ?? 0) > 0).sort((a, b) => (b.wordEstimate ?? 0) - (a.wordEstimate ?? 0)),
  )
  take('The longest', longest, longest ? `about ${(longest.wordEstimate ?? 0).toLocaleString('en-US')} words` : '')
  take('No date', free(pool.filter((c) => Number.isNaN(time(c)))))
  const names = [...new Set(pool.map((c) => c.heldName).filter(Boolean))]
  for (const name of names) take(`By "${name}"`, free(pool.filter((c) => c.heldName === name)))
  return picks
}

/** The connected account isn't the signed-in wallet: the app doesn't prompt (Global Constraints). */
export const switchWalletSentence = (wallet: string) => `Switch to ${shortenHex(wallet)} in your wallet to sign.`

const SIGNATURE_MS = 30 * 60 * 1000
export const signatureUntil = (issuedAt: string) => new Date(Date.parse(issuedAt) + SIGNATURE_MS)

/** The author-facing sentence for a refusal (UX §5, call 6); anything unknown is the server's own text. */
export function refusalSentence(
  e: RepublishRefusal,
  m: Migration,
  /** `issuedAt` is the kept signature's, which a newer read of the batch doesn't move. */
  ctx: { batch?: ApprovalBatch; issuedAt?: string; wallet?: string } = {},
): string {
  const { batch } = ctx
  switch (e.code) {
    case 'list_changed': {
      const count = typeof e.extra.count === 'number' ? e.extra.count : null
      const was = batch?.count
      if (count != null && was != null && count !== was) {
        return `The list changed before it was approved. It's ${plural(count, 'post')} now, not ${was}. Nothing was approved.`
      }
      if (count != null) {
        return `The list changed before it was approved. It's still ${plural(count, 'post')}, but not the same ones.`
      }
      return 'The list changed before it was approved. Nothing was approved.'
    }
    case 'link_gone':
      return `The link to your PermaPress page isn't on ${m.site} any more. Put it back, then approve.`
    case 'link_unchecked':
      return ctx.issuedAt
        ? `${m.site} didn't answer in time. Your signature works until ${formatTime(signatureUntil(ctx.issuedAt).toISOString())}.`
        : `${m.site} didn't answer in time. Try again in a minute.`
    case 'signature_expired':
      return 'Your signature is more than 30 minutes old. Sign again.'
    case 'bad_signature':
      return "The signature doesn't match this list. Sign again."
    case 'wrong_signer':
      return ctx.wallet
        ? switchWalletSentence(ctx.wallet)
        : 'A different wallet signed this list. Switch to the wallet you signed in with.'
    case 'paused':
      return 'This Re-publish is paused. Resume it, then publish.'
    case 'not_ready':
      return `PermaPress is still reading ${m.site}. Publish once Posts found is done.`
    case 'nothing_selected':
      return 'No posts are ticked in Which posts.'
    case 'needs_test':
      return 'Test a post first: the map changed since the last test.'
    case 'over_limit': {
      const limit = batch?.limits.perMigration
      return limit
        ? `A Re-publish can publish up to ${limit} posts at once. Untick some, or publish these and approve the rest after.`
        : e.message
    }
    case 'grant_inactive':
      return "The Auto-publish key isn't active. Set it up again, then publish."
    case 'support_republish':
      return "Support can't approve a Re-publish. The owner signs it."
    default:
      return e.message
  }
}

/**
 * The fact beside **Publish {n} posts** while the server names a blocker (call 4), in the order
 * the author clears them. `grant_inactive` doesn't block: the verb becomes **Set up and publish**.
 */
export function blockerFact(batch: ApprovalBatch, m: Migration): string | null {
  const order: Blocker[] = ['paused', 'nothing_selected', 'needs_test', 'over_limit']
  const first = order.find((b) => batch.blockers.includes(b))
  if (!first) return null
  return refusalSentence(new RepublishRefusal(first, 409, first, {}), m, { batch })
}

const titleKey = (title: string) => title.trim().toLowerCase()

/**
 * P8: a public post whose title matches one of the author's published Posts keeps its box and
 * says so. The server matches by address and can't see Bring-in posts; this is the app's check.
 */
export function sameTitleFacts(
  candidates: Candidate[],
  posts: { title: string; datePublished: string | null; published: boolean }[],
): Map<number, string> {
  const byTitle = new Map<string, string | null>()
  for (const p of posts) {
    const key = titleKey(p.title)
    if (p.published && key && !byTitle.has(key)) byTitle.set(key, p.datePublished)
  }
  const out = new Map<number, string>()
  for (const c of candidates) {
    if (c.state === 'excluded' || c.state === 'found') continue
    const key = titleKey(c.title)
    if (!key || !byTitle.has(key)) continue
    const date = byTitle.get(key)
    out.set(c.id, date ? `Same title as a post you published ${formatDay(date)}.` : 'Same title as a post you published.')
  }
  return out
}

// The API's /sample reads the same states (SAMPLE_STATES in site_migration/views.py).
const SAMPLE_STATES = new Set<Candidate['state']>(['inspected', 'approved', 'queued'])

/**
 * Where a found post sits in `GET …/sample`'s order: inspected, approved and queued posts,
 * newest first, undated last, then by id. Null for a post the sample doesn't serve.
 */
export function sampleIndexOf(candidates: Candidate[], candidateId: number): number | null {
  const rows = candidates
    .filter((c) => SAMPLE_STATES.has(c.state))
    .sort((a, b) => {
      const ta = time(a)
      const tb = time(b)
      if (Number.isNaN(ta) !== Number.isNaN(tb)) return Number.isNaN(ta) ? 1 : -1
      if (!Number.isNaN(ta) && ta !== tb) return tb - ta
      return a.id - b.id
    })
  const i = rows.findIndex((c) => c.id === candidateId)
  return i < 0 ? null : i
}

/**
 * Needs you: this Re-publish's held and failed runs, oldest first, read from its posts. The
 * candidate list is the Re-publish's whole list and is re-read as progress moves; the pipeline's
 * `/runs` holds only its newest 50 and isn't polled while the pipeline is off.
 */
export function needsYouRuns(candidates: Candidate[]): FeedItemRunResponse[] {
  const byId = new Map<number, FeedItemRunResponse>()
  for (const c of candidates) {
    if (c.run && (c.run.status === 'held' || c.run.status === 'failed')) byId.set(c.run.id, c.run)
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
}

/**
 * The confirm's home line (UX §5), and whether the title publishes first. `titlePublished` is the
 * home the title step published in this visit: the title names it from then on, whether or not
 * the Publication row has caught up.
 */
export function homeLine(o: {
  home: CanonicalHome
  titleHome: CanonicalHome
  titlePublished?: CanonicalHome | null
  site: string
  publicationName: string
}): { needsTitle: boolean; sentence: string } {
  const needsTitle = o.home !== (o.titlePublished ?? o.titleHome)
  const home =
    o.home === 'source'
      ? `${o.site} stays home for search engines.`
      : `${o.publicationName} is home for search engines.`
  const title = needsTitle ? `${o.publicationName} is published first to say so.` : `${o.publicationName} already says so.`
  return { needsTitle, sentence: `${home} ${title}` }
}
