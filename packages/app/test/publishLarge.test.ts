/**
 * Publishes graphs too large for one transaction through `runPublish` and Seed's real publish
 * machine, which splits them into several `multiPublish` parts inside one run (Seed 0.8.3, ADR
 * 0036). Asserts outcomes only: every send under the cap and everything published, or a refusal
 * with the author's line.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Item } from '@seedprotocol/sdk'
import { waitForPublishActor } from '@seedprotocol/publish'
import { formatPublishRecordFailure } from '~/helpers/formatPublishFailureMessage'
import { runPublish, type RunPublishParams, type RunPublishResult } from '~/helpers/runPublish'
import { relationListField } from '~/helpers/portfolioStore'
import { readRelationList, setRelationList } from '~/helpers/portfolioLists'
import { startPublishHarness, type PublishHarness } from './publishHarness'
import { buildLargePortfolio, buildLargePost, buildLargePublication, buildOversizedIdentity, filler } from './largeGraphs'

/** Seed's default `maxPublishGas`, the per-transaction cap. */
const CAP = 16_000_000n

/** 4 sections of 4 clips, each clip with its own draft Post: 37 seeds. */
const PORTFOLIO_SECTIONS = 4
const PORTFOLIO_CLIPS_PER_SECTION = 4
/** A Post with 26 draft authors and a draft Publication: 29 seeds, plus the body's storage seed. */
const POST_AUTHORS = 26
/** 13 admins and 13 staff, one admin also staff: 27 seeds. */
const PUBLICATION_ADMINS = 13
const PUBLICATION_STAFF = 13
/** Draft clips added to a published section, each naming its own draft Post. */
const ADDED_CLIPS = 8
/**
 * Below the oversized Identity's own request on Seed's local estimate and above its avatar's storage
 * seed. Since 0.8.4 that estimate is 350,000 per new pair, 140,000 per attestation and 710 per
 * attested byte, times 1.3 headroom: the storage seed comes to under 1,000,000 and the Identity to
 * between 2,000,000 and 3,000,000 (600,000, the 0.8.3 value, now refused the storage seed first).
 * Seed refuses in `checking`, before uploads.
 */
const SMALL_MAX_PUBLISH_GAS = 1_500_000n
/**
 * Below any transaction that creates a seed on the stand-in chain (at least 581,000: base, a seed
 * and its version, one attestation). Seed's local estimate passes at the default cap, so it uploads
 * and then refuses at the send, when the RPC estimate fails.
 */
const SMALL_BLOCK_GAS_LIMIT = 250_000n

const SETUP_TIMEOUT_MS = 60_000
const LARGE_PUBLISH_TIMEOUT_MS = 180_000

const UID = /^0x[0-9a-f]{64}$/

const RELATED_MODEL: Record<string, string> = {
  sections: 'PortfolioSection',
  clips: 'PortfolioClip',
  post: 'Post',
  authors: 'Identity',
  publication: 'Publication',
  admins: 'Identity',
  staff: 'Identity',
}

type RunContext = { error?: { code?: unknown; message?: string }; expectedPublishTransactions?: number }

/**
 * Runs a Publish of `item` and waits for it. Returns the run's result, its error if it ended in
 * one, and the transactions Seed's `checking` expected.
 */
async function publish(h: PublishHarness, item: Item<any>, extra: Partial<RunPublishParams> = {}) {
  const result: RunPublishResult = await runPublish({
    item,
    publishMode: 'patch',
    activeAccount: h.account,
    getAddressForPublish: () => h.getAddress(),
    ...extra,
  })
  let error: { code?: unknown; message: string } | null = null
  let expected: number | undefined
  if (result.outcome === 'started') {
    try {
      await waitForPublishActor(result.publish, item.seedLocalId)
    } catch (e) {
      const context = (result.publish.getSnapshot() as { context?: RunContext }).context
      error = {
        code: context?.error?.code ?? (e as { code?: unknown }).code,
        message: context?.error?.message ?? (e instanceof Error ? e.message : String(e)),
      }
    }
    expected = (result.publish.getSnapshot() as { context?: RunContext }).context?.expectedPublishTransactions
  }
  return { result, error, expected }
}

describe('large publishes', () => {
  let h: PublishHarness

  beforeAll(async () => {
    h = await startPublishHarness()
  }, SETUP_TIMEOUT_MS)

  afterAll(async () => {
    await h?.stop()
  })

  /** Every send since `since` landed under the cap; returns them. */
  function expectSendsUnderCap(since: number) {
    const sends = h.sends.slice(since)
    expect(sends.length).toBeGreaterThan(0)
    for (const send of sends) {
      expect(send.reverted).toBe(false)
      expect(send.gas).toBeLessThanOrEqual(CAP)
      expect(send.gasLimit).toBeLessThanOrEqual(CAP)
    }
    return sends
  }

  /**
   * One run split into parts: more than one send, each part holding several seeds (siblings share
   * a transaction, which the 0275 planner couldn't do), and Seed's expected count a lower bound.
   */
  function expectSplit(sends: { seeds: number }[], seeds: number, expected: number | undefined) {
    expect(sends.length).toBeGreaterThan(1)
    expect(sends.reduce((n, s) => n + s.seeds, 0)).toBe(seeds)
    expect(sends.length).toBeLessThan(seeds / 2)
    expect(expected).toBeGreaterThanOrEqual(1)
    expect(expected!).toBeLessThanOrEqual(sends.length)
  }

  async function expectPublished(items: Item<any>[]) {
    for (const item of items) {
      const { seedUid } = await h.reload(item)
      expect({ model: item.modelName, seedUid }).toEqual({ model: item.modelName, seedUid: expect.stringMatching(UID) })
    }
  }

  /** The items a relation or list-of-relations property names. */
  async function related(item: Item<any>, property: string): Promise<Item<any>[]> {
    const value = (await h.reload(item))[property] as string | string[] | undefined
    const ids = Array.isArray(value) ? value : value ? [value] : []
    return Promise.all(ids.map((seedLocalId) => h.reload({ modelName: RELATED_MODEL[property]!, seedLocalId } as Item<any>)))
  }

  test(
    'a large Portfolio publishes in one run of several transactions under the cap',
    async () => {
      const since = h.sends.length
      const portfolio = await buildLargePortfolio(h, { sections: PORTFOLIO_SECTIONS, clipsPerSection: PORTFOLIO_CLIPS_PER_SECTION })

      const { result, error, expected } = await publish(h, portfolio)

      expect(result.outcome).toBe('started')
      expect(error).toBeNull()
      const sections = await related(portfolio, 'sections')
      const clips = (await Promise.all(sections.map((s) => related(s, 'clips')))).flat()
      const posts = (await Promise.all(clips.map((c) => related(c, 'post')))).flat()
      expect(posts.length).toBe(PORTFOLIO_SECTIONS * PORTFOLIO_CLIPS_PER_SECTION)
      const items = [portfolio, ...sections, ...clips, ...posts]
      expectSplit(expectSendsUnderCap(since), items.length, expected)
      await expectPublished(items)
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )

  test(
    'a large Post publishes in one run of several transactions under the cap',
    async () => {
      const since = h.sends.length
      const post = await buildLargePost(h, { authors: POST_AUTHORS })

      const { result, error, expected } = await publish(h, post)

      expect(result.outcome).toBe('started')
      expect(error).toBeNull()
      const authors = await related(post, 'authors')
      const publications = await related(post, 'publication')
      expect(authors.length).toBe(POST_AUTHORS)
      expect(publications.length).toBe(1)
      // The body's Html storage seed is the one more.
      expectSplit(expectSendsUnderCap(since), 1 + authors.length + publications.length + 1, expected)
      await expectPublished([post, ...authors, ...publications])
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )

  test(
    'a large Publication publishes in one run of several transactions under the cap',
    async () => {
      const since = h.sends.length
      const publication = await buildLargePublication(h, { admins: PUBLICATION_ADMINS, staff: PUBLICATION_STAFF })

      const { result, error, expected } = await publish(h, publication)

      expect(result.outcome).toBe('started')
      expect(error).toBeNull()
      const admins = await related(publication, 'admins')
      const staff = await related(publication, 'staff')
      expect(admins.length).toBe(PUBLICATION_ADMINS)
      expect(staff.length).toBe(PUBLICATION_STAFF + 1)
      const people = new Set([...admins, ...staff].map((p) => p.seedLocalId))
      expectSplit(expectSendsUnderCap(since), 1 + people.size, expected)
      await expectPublished([publication, ...admins, ...staff])
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )

  test(
    'an edited section published first goes out in several transactions under the cap',
    async () => {
      const clipWithPost = async (label: string) => {
        const post = await h.createDraft('Post', { title: `Post for ${label}`, summary: filler(`Summary of ${label}`) })
        return h.createDraft('PortfolioClip', {
          title: label,
          kind: 'article',
          outlet: filler(`${label} outlet`),
          note: filler(`${label} note`),
          post: post.seedLocalId,
        })
      }
      const firstClip = await clipWithPost('Edited 0')
      const section = await h.createDraft('PortfolioSection', { name: 'Edited section', order: '0', clips: [firstClip.seedLocalId] })
      const portfolio = await h.createDraft('Portfolio', { name: 'Edited Portfolio', sections: [section.seedLocalId] })
      const setup = await publish(h, portfolio)
      expect(setup.error).toBeNull()
      expect((await h.reload(section)).seedUid).toMatch(UID)

      const added: Item<any>[] = []
      for (let i = 1; i <= ADDED_CLIPS; i++) added.push(await clipWithPost(`Edited ${i}`))
      const field = relationListField(await h.reload(section), 'clips')
      await setRelationList(field, [...readRelationList(field), ...added.map((c) => c.seedLocalId)])
      const since = h.sends.length

      // The app's guard when only the section changed: its run publishes, the portfolio's is skipped.
      const { result, error } = await publish(h, portfolio, {
        publishFirst: [await h.reload(section)],
        patchGuard: { hasPublishedAnchor: true, pendingCount: 1, ownPendingCount: 0, diffLoading: false },
      })

      expect(result).toEqual({ outcome: 'publishedFirstOnly' })
      expect(error).toBeNull()
      expect(expectSendsUnderCap(since).length).toBeGreaterThan(1)
      const clips = await related(section, 'clips')
      expect(clips.length).toBe(ADDED_CLIPS + 1)
      const posts = (await Promise.all(clips.map((c) => related(c, 'post')))).flat()
      await expectPublished([portfolio, section, ...clips, ...posts])
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )

  test(
    'a second Publish after a failed part replaces the parked run and sends only what is left',
    async () => {
      const since = h.sends.length
      const post = await buildLargePost(h, { authors: POST_AUTHORS })
      const authors = await related(post, 'authors')
      const publications = await related(post, 'publication')
      const items = [post, ...authors, ...publications]
      // The first part lands; the second part's send reverts.
      h.failSend(since + 1)

      const first = await publish(h, post)

      expect(first.result.outcome).toBe('started')
      expect(first.error).not.toBeNull()
      const firstSends = h.sends.slice(since)
      expect(firstSends.map((s) => s.reverted)).toEqual([false, true])
      expect((await h.reload(post)).seedUid).toBeFalsy()
      const published: Item<any>[] = []
      for (const item of items) if ((await h.reload(item)).seedUid) published.push(item)
      // The first part's seeds stay published: the drafts it held (and maybe the body's storage seed).
      expect(published.length).toBeGreaterThan(0)
      expect(published.length).toBeLessThanOrEqual(firstSends[0]!.seeds)
      expect(published).not.toContain(post)

      const again = h.sends.length
      const uploads = h.uploads
      const second = await publish(h, post)

      // Seed 0.8.3: no `in_progress` refusal and no stopPublish; the new run replaces the parked one.
      expect(second.result.outcome).toBe('started')
      expect(second.error).toBeNull()
      // It reuses the parked run's uploads.
      expect(h.uploads).toBe(uploads)
      const seeds = expectSendsUnderCap(again).reduce((n, s) => n + s.seeds, 0)
      // Every seed is created once across both Publishes.
      expect(firstSends[0]!.seeds + seeds).toBe(items.length + 1)
      await expectPublished(items)
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )
})

describe('an item too large for a transaction on its own', () => {
  test(
    'is refused before any upload when it is over maxPublishGas, with the author’s line',
    async () => {
      const h = await startPublishHarness({ maxPublishGas: SMALL_MAX_PUBLISH_GAS })
      try {
        const identity = await buildOversizedIdentity(h)

        const { result, error } = await publish(h, identity)

        expect(result.outcome).toBe('started')
        expect(error?.code).toBe('PUBLISH_TOO_LARGE')
        expect(error?.message).toMatch(new RegExp(`^Item ${identity.seedLocalId} is too large for one transaction`))
        expect(formatPublishRecordFailure({ errorCode: 'PUBLISH_TOO_LARGE', errorMessage: error!.message })).toMatch(
          /one item in this publish is too large for a transaction on its own/,
        )
        expect(h.uploads).toBe(0)
        expect(h.sends.length).toBe(0)
        expect((await h.reload(identity)).seedUid).toBeFalsy()
      } finally {
        await h.stop()
      }
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )

  test(
    'is refused before any send on a chain whose blocks it doesn’t fit, with the same line',
    async () => {
      const h = await startPublishHarness({ blockGasLimit: SMALL_BLOCK_GAS_LIMIT })
      try {
        const identity = await buildOversizedIdentity(h)

        const { result, error } = await publish(h, identity)

        expect(result.outcome).toBe('started')
        expect(error?.code).toBe('PUBLISH_TOO_LARGE')
        expect(formatPublishRecordFailure({ errorCode: 'PUBLISH_TOO_LARGE', errorMessage: error!.message })).toMatch(
          /one item in this publish is too large for a transaction on its own/,
        )
        expect(h.sends.length).toBe(0)
        expect((await h.reload(identity)).seedUid).toBeFalsy()
      } finally {
        await h.stop()
      }
    },
    LARGE_PUBLISH_TIMEOUT_MS,
  )
})
