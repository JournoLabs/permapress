import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SourceNode } from '@seedprotocol/mapping'
import { testFeedItem } from '~/helpers/autoPublishApi'
import {
  feedItemKey,
  pickTestItems,
  sameTestSettings,
  skipReason,
  testOrder,
  type FeedTest,
  type FeedTestAnswer,
  type FeedTestItem,
  type FeedTestRow,
  type FeedTestSettings,
} from '~/helpers/feedTest'
import { ApiError } from '~/helpers/permapressApi'
import { errorMessage } from '~/hooks/useFeedMapStatus'
import { useLatestCallback } from '~/hooks/useLatestCallback'
import { supportErrorSentence, supportRefusalFor, supportRefusalLine } from '~/support/supportCopy'

/** Ends a test: only answered rows stay, and none is left with nothing to show. */
function ended(test: FeedTest, problem: FeedTest['problem'] = null): FeedTest | null {
  const rows = test.rows.filter((row) => row.answer).map((row): FeedTestRow => ({ ...row, state: 'done' }))
  if (rows.length === 0 && !problem) return null
  return { ...test, running: false, rows, problem: problem && { ...problem, ran: rows.length > 0 } }
}

const withRow = (test: FeedTest, key: string, change: Partial<FeedTestRow>): FeedTest => ({
  ...test,
  rows: test.rows.map((row) => (row.item.key === key ? { ...row, ...change } : row)),
})

/**
 * Run test over the feed: up to five items, one request at a time, the previewed one first. Its
 * answers are the server's and belong to the settings it started on.
 */
export function useFeedTest({
  pipelineId,
  feedItems,
  previewIndex,
  settings,
  uidSwaps,
  ensureSession,
  noteSupportRefusal,
  onNoSession,
}: {
  pipelineId: number | null
  feedItems: SourceNode[][]
  previewIndex: number
  /** The page's settings and the saved ones, now; null before the first Save. */
  settings: FeedTestSettings | null
  /** Identities' uids by the local ids they had before they were published. */
  uidSwaps: ReadonlyMap<string, string>
  ensureSession: () => Promise<string | null>
  /** Support mode: hears each failure, so a refusal makes the page read-only. */
  noteSupportRefusal: ((err: unknown) => boolean) | null
  onNoSession: () => void
}) {
  const [test, setTest] = useState<FeedTest | null>(null)
  const [starting, setStarting] = useState(false)
  // Which run may still write. Bumped by every start, Stop, change of pipeline and unmount.
  const current = useRef(0)
  const active = useRef(false)

  const cancel = useCallback(() => {
    current.current += 1
    active.current = false
  }, [])
  useEffect(
    () => () => {
      cancel()
      setTest(null)
      setStarting(false)
    },
    [cancel, pipelineId],
  )

  const reasonOf = (err: unknown): string => {
    noteSupportRefusal?.(err)
    const refusal = noteSupportRefusal ? supportRefusalFor(err) : null
    if (refusal) return supportRefusalLine(refusal)
    if (!noteSupportRefusal && err instanceof ApiError && err.status === 401) {
      return 'Your billing session ended. Run the test again to sign in.'
    }
    const message = errorMessage(err)
    return supportErrorSentence(message) ?? message
  }

  /** Tests `items` in order. `begin` draws them; a failure ends the test and sends nothing more. */
  const send = async (items: FeedTestItem[], begin: () => void) => {
    if (active.current || pipelineId == null || !settings || items.length === 0) return
    active.current = true
    const mine = ++current.current
    const live = () => current.current === mine
    const when = settings.saved.publishWhen
    const testId = crypto.randomUUID()
    setStarting(true)
    try {
      const token = await ensureSession()
      if (!live()) return
      if (!token) {
        onNoSession()
        return
      }
      begin()
      for (const item of items) {
        setTest((prev) => prev && withRow(prev, item.key, { state: 'testing' }))
        const response = await testFeedItem(token, pipelineId, { testId, item: item.ref, itemIndex: item.index })
        if (!live()) return
        const answer: FeedTestAnswer = {
          ...response,
          skipReason: response.outcome === 'skip' ? skipReason(when, response.unmet ?? [], item.sources) : null,
        }
        setTest((prev) => prev && withRow(prev, item.key, { state: 'done', answer }))
      }
      setTest((prev) => prev && ended(prev))
    } catch (err) {
      if (!live()) return
      const reason = reasonOf(err)
      setTest((prev) => prev && ended(prev, { ran: false, reason }))
    } finally {
      if (live()) {
        active.current = false
        setStarting(false)
      }
    }
  }

  const run = useLatestCallback(async () => {
    if (!settings) return
    const items = pickTestItems(feedItems, previewIndex)
    const previewKey = feedItemKey(feedItems[previewIndex] ?? [], previewIndex)
    await send(testOrder(items, previewKey), () =>
      setTest({
        settings,
        running: true,
        rows: items.map((item) => ({ item, state: 'waiting', answer: null })),
        total: items.length,
        problem: null,
      }),
    )
  })

  const stop = useCallback(() => {
    cancel()
    setStarting(false)
    setTest((prev) => prev && ended(prev))
  }, [cancel])

  const stale = useMemo(
    () => Boolean(test && (!settings || !sameTestSettings(test.settings, settings, uidSwaps))),
    [settings, test, uidSwaps],
  )

  /** Tests one item again; its answer stands until a new one comes. */
  const testAgain = useLatestCallback(async (key: string) => {
    const row = test?.rows.find((r) => r.item.key === key)
    // Its neighbours' answers are for the settings the test started on.
    if (!row || stale) return
    await send([row.item], () => setTest((prev) => prev && { ...prev, running: true, problem: null }))
  })

  return { test, running: starting || Boolean(test?.running), stale, run, stop, testAgain }
}
