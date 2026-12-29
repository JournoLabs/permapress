import type { SourceNode } from '@seedprotocol/mapping'
import type { FeedItemTestResponse } from '~/helpers/autoPublishApi'
import { feedTestSettingsKey, type FeedMapSavedConfig } from '~/helpers/feedMapDraft'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import type { FeedMapStepId } from '~/helpers/feedMapSteps'
import { whenConditionText, type PublishWhen } from '~/helpers/feedMapWhen'
import { ANSWER_LABEL, type TestAnswerKind } from '~/helpers/testAnswer'

/** Run test over a feed: which items it covers and what each answer says. No React, no requests. */

export const TEST_LIMIT = 5

export type FeedItemRef = { guid?: string; id?: string; link?: string }

export type FeedTestItem = {
  key: string
  /** Its place in the feed when the test started. */
  index: number
  title: string
  ref: FeedItemRef
  sources: SourceNode[]
}

export type FeedTestAnswer = FeedItemTestResponse & { skipReason: string | null }

export type FeedTestRow = {
  item: FeedTestItem
  state: 'waiting' | 'testing' | 'done'
  /** Kept while the item is tested again. */
  answer: FeedTestAnswer | null
}

/** The page's settings and the saved ones. The server tests the saved ones. */
export type FeedTestSettings = { page: FeedMapSavedConfig; saved: FeedMapSavedConfig }

export type FeedTest = {
  settings: FeedTestSettings
  running: boolean
  /** In the feed's order. */
  rows: FeedTestRow[]
  /** Items picked at the start. Stop drops the untested rows, so `rows` can be shorter. */
  total: number
  /** Why it ended early. `ran: false` means the first item never got an answer. */
  problem: { ran: boolean; reason: string } | null
}

export type FixTarget = { step: FeedMapStepId; label: string; field?: string; author?: string }

const REF_NAMES = ['guid', 'id', 'link'] as const

export function feedItemRef(sources: SourceNode[]): FeedItemRef {
  const ref: FeedItemRef = {}
  for (const name of REF_NAMES) {
    const value = sources.find((source) => source.id === `rss-${name}`)?.value.trim()
    if (value) ref[name] = value
  }
  return ref
}

/** An element with attributes and no text reaches the page as its JSON; ingest passes over it. */
function isElementJson(value: string): boolean {
  if (!value.startsWith('{')) return false
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object'
  } catch {
    return false
  }
}

/** The key ingest knows the item by; one with none of the three is known by its place and title. */
export function feedItemKey(sources: SourceNode[], index: number): string {
  const ref = feedItemRef(sources)
  for (const name of REF_NAMES) {
    const value = ref[name]
    if (value && !isElementJson(value)) return value
  }
  return `#${index} ${sampleItemTitle(sources)}`
}

/** Where a tested item is in the feed as loaded now, or -1. */
export function indexOfItem(feedItems: SourceNode[][], item: Pick<FeedTestItem, 'key' | 'index'>): number {
  const at = (index: number) => {
    const sources = feedItems[index]
    return sources !== undefined && feedItemKey(sources, index) === item.key
  }
  return at(item.index) ? item.index : feedItems.findIndex((_, index) => at(index))
}

/** The previewed item and the newest others, in the feed's order. Entries that share a key are one item. */
export function pickTestItems(feedItems: SourceNode[][], previewIndex: number): FeedTestItem[] {
  const picked = new Map<string, FeedTestItem>()
  for (const index of [previewIndex, ...feedItems.keys()]) {
    const sources = feedItems[index]
    if (!sources || picked.size === TEST_LIMIT) continue
    const key = feedItemKey(sources, index)
    if (picked.has(key)) continue
    picked.set(key, { key, index, title: sampleItemTitle(sources), ref: feedItemRef(sources), sources })
  }
  return [...picked.values()].sort((a, b) => a.index - b.index)
}

export function testOrder(items: FeedTestItem[], previewKey: string): FeedTestItem[] {
  return [...items.filter((item) => item.key === previewKey), ...items.filter((item) => item.key !== previewKey)]
}

const KINDS: TestAnswerKind[] = ['publish', 'hold', 'skip', 'fail']

export function testTotals(rows: FeedTestRow[]): string {
  const answers = rows.flatMap((row) => row.answer?.outcome ?? [])
  if (answers.length > 1 && answers.every((kind) => kind === 'publish')) return `All ${answers.length} would publish`
  return KINDS.map((kind) => ({ kind, n: answers.filter((k) => k === kind).length }))
    .filter(({ n }) => n > 0)
    .map(({ kind, n }) => `${n} ${ANSWER_LABEL[kind].toLowerCase()}`)
    .join(' · ')
}

export function testHeading(test: FeedTest): string {
  const answered = test.rows.filter((row) => row.answer).length
  return test.running || answered < test.total ? `Tested ${answered} of ${test.total}` : testTotals(test.rows)
}

/** The conditions a skipped item didn't meet; `unmet` indexes the saved When. */
export function skipReason(when: PublishWhen, unmet: number[], sources: SourceNode[]): string {
  const said = unmet.flatMap((index) => {
    const condition = when.conditions[index]
    return condition ? whenConditionText(condition, sources) : []
  })
  return said.length > 0 ? `Doesn’t meet “${said.join(' or ')}”.` : 'Which items leaves it out.'
}

/** The second half of an answer's line; a publishing item has one only for its new stand-ins (0251). */
export function answerReason(answer: FeedTestAnswer): string | null {
  if (answer.outcome === 'publish' && answer.newStandIns?.length) {
    const names = answer.newStandIns
    return `Under ${names.length === 1 ? 'a new kept byline' : 'new kept bylines'}: ${names.join(', ')}.`
  }
  return answer.outcome === 'skip' ? answer.skipReason : answer.reason
}

export function answerLine(answer: FeedTestAnswer): string {
  return [`${ANSWER_LABEL[answer.outcome]}.`, answerReason(answer)].filter(Boolean).join(' ')
}

/** The setting behind an answer, or null when no setting is. */
export function fixFor(answer: FeedTestAnswer): FixTarget | null {
  if (answer.outcome === 'skip') return { step: 'when', label: 'Open Which items' }
  if (answer.outcome !== 'hold' || !answer.field) return null
  if (answer.field === 'authors') {
    return { step: 'authors', label: 'Decide who this is', author: answer.heldAuthor ?? undefined }
  }
  return { step: 'shape', label: 'Choose another source', field: answer.field }
}

/** What the preview says of its item, or null when no test speaks for it. */
export function previewLine(test: FeedTest | null, key: string, stale: boolean): string | null {
  if (!test || stale || test.rows.length === 0) return null
  const row = test.rows.find((r) => r.item.key === key)
  if (!row) return 'Not in this test. Run test again to include this item.'
  if (row.state === 'testing') return 'Testing this item…'
  if (!row.answer) return 'Waiting to be tested'
  if (row.answer.outcome !== 'publish') return answerLine(row.answer)
  return ['Would publish as shown here.', answerReason(row.answer)].filter(Boolean).join(' ')
}

/**
 * Whether a test's answers still hold: neither the page nor the saved settings differ from when it
 * started. Both, because an author's assignment is on the page before the server has it (0185).
 */
export function sameTestSettings(
  a: FeedTestSettings,
  b: FeedTestSettings,
  uidSwaps: ReadonlyMap<string, string>,
): boolean {
  const same = (x: FeedMapSavedConfig, y: FeedMapSavedConfig) =>
    feedTestSettingsKey(x, uidSwaps) === feedTestSettingsKey(y, uidSwaps)
  return same(a.page, b.page) && same(a.saved, b.saved)
}

export function staleAdvice(saved: boolean): string {
  return saved ? 'Run the test again to check them.' : 'Save, then run the test again.'
}

export function fixNoteLine({ changed, saved }: { changed: boolean; saved: boolean }): string | null {
  if (!changed) return null
  return saved ? 'Changed. Run the test again to check it.' : 'Changed. Save, then run the test again to check it.'
}
