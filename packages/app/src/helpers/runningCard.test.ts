import { describe, expect, test } from 'bun:test'
import type { PublishProcessRecord } from '@seedprotocol/publish'
import { NO_TAB_LINE, publishCardRun } from './publishCardRun'
import { cardModel, leavesWhenOpened, type CardRun } from './runningCard'
import type { RunView } from 'durable-runs'
import { addWorkCardRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { feedMapCardRun } from '~/services/feedMapClose/feedMapCloseRun'

const run = (over: Partial<CardRun>): CardRun => ({
  key: 'k',
  name: 'Letters, November',
  href: '/activity',
  needs: 'tab',
  phase: 'live',
  step: 'Uploading',
  since: 0,
  startedAt: 0,
  ...over,
})

describe('the Running card (0262)', () => {
  test('is drawn only when there is something to show', () => {
    expect(cardModel([], 0)).toBeNull()
  })

  test('a live row reads its step and seconds, and the foot asks for the tab', () => {
    const card = cardModel([run({ since: 1000 })], 13_400)!
    expect(card.label).toBe('Running')
    expect(card.rows[0]!.text).toBe('Uploading · 12s')
    expect(card.sentence).toBe('Keep this tab open until this finishes.')
  })

  test('the screen reader hears the step, never the seconds', () => {
    const at = (now: number) => cardModel([run({})], now)!.announce
    expect(at(1000)).toBe(at(9000))
    expect(at(1000)).toBe('Letters, November: Uploading')
  })

  test('labels: Finished once nothing is live, Didn’t finish if a row failed', () => {
    expect(cardModel([run({ phase: 'done', line: 'Published' })], 0)!.label).toBe('Finished')
    expect(
      cardModel([run({ phase: 'done', line: 'Published' }), run({ key: 'b', phase: 'failed', line: 'Couldn’t upload.' })], 0)!
        .label,
    ).toBe('Didn’t finish')
    expect(cardModel([run({ phase: 'failed', line: 'x' })], 0)!.sentence).toBeNull()
  })

  test('shows the three newest and says there are more', () => {
    const runs = [1, 2, 3, 4].map((n) => run({ key: `r${n}`, name: `Run ${n}`, startedAt: n }))
    const card = cardModel(runs, 0)!
    expect(card.rows.map((row) => row.name)).toEqual(['Run 4', 'Run 3', 'Run 2'])
    expect(card.more).toBe(true)
  })

  test('the strictest live need wins the foot', () => {
    const card = cardModel([run({}), run({ key: 'p', needs: 'page' })], 0)!
    expect(card.sentence).toBe('Stay on this page until this finishes.')
  })
  test('a run in another tab says so, and the foot asks for that tab', () => {
    const card = cardModel([run({ since: 1000, elsewhere: true })], 3000)!
    expect(card.rows[0]!.text).toBe('Uploading · 2s · in another tab')
    expect(card.sentence).toBe('Running in another tab. Keep that tab open until this finishes.')
  })

  test('with a run here too, the foot is this tab’s', () => {
    const card = cardModel([run({ elsewhere: true }), run({ key: 'h' })], 0)!
    expect(card.sentence).toBe('Keep this tab open until this finishes.')
  })

  test('a finished run from another tab reads plainly', () => {
    const card = cardModel([run({ phase: 'done', line: 'Published', elsewhere: true })], 0)!
    expect(card.rows[0]!.text).toBe('Published')
    expect(card.sentence).toBeNull()
  })
})

describe('a publish as a row', () => {
  const record = (over: Partial<PublishProcessRecord>): PublishProcessRecord => ({
    id: 4,
    seedLocalId: 'seed',
    modelName: 'Post',
    status: 'in_progress',
    startedAt: 100,
    persistedSnapshot: JSON.stringify({ value: 'uploadingViaBundler' }),
    ...over,
  })
  const row = (over: Partial<PublishProcessRecord>) =>
    publishCardRun({ record: record(over), name: 'Letters', loadedAt: 1000, stepSince: () => 500 })

  test('live, at 0077’s step', () => {
    expect(row({})).toMatchObject({ phase: 'live', step: 'Uploading', since: 500, href: '/activity/publish/4' })
  })

  test('one that ended before this load is Runs’, not the card’s', () => {
    expect(row({ status: 'completed', completedAt: 900 })).toBeNull()
  })

  test('published this load: sealed', () => {
    expect(row({ status: 'completed', completedAt: 1200 })).toMatchObject({ phase: 'done', line: 'Published', sealed: true })
  })

  test('a failure says what didn’t happen, starting Couldn’t', () => {
    const failed = row({
      status: 'failed',
      completedAt: 1200,
      errorStep: 'uploadingViaBundler',
      persistedSnapshot: JSON.stringify({ value: 'failure' }),
    })
    expect(failed).toMatchObject({ phase: 'failed', line: 'Couldn’t upload. Nothing was published.' })
  })

  test('waiting for Retry is a failure the author has to open', () => {
    const waiting = row({ persistedSnapshot: JSON.stringify({ value: 'attestationFailureRecoverable' }) })
    expect(waiting?.phase).toBe('failed')
    expect(waiting?.line?.startsWith('Couldn’t')).toBe(true)
  })

  test('waiting for Retry stays on the card when it’s opened; one that ended leaves', () => {
    const waiting = row({ persistedSnapshot: JSON.stringify({ value: 'attestationFailureRecoverable' }) })!
    expect(waiting.line).toBe('Couldn’t attest. Open it to try again.')
    expect(leavesWhenOpened(waiting)).toBe(false)
    expect(leavesWhenOpened(row({ status: 'completed', completedAt: 1200 })!)).toBe(true)
    expect(leavesWhenOpened(row({})!)).toBe(false)
  })

  test('one that failed while attesting has nothing to retry, so it says to publish again', () => {
    const failed = row({
      status: 'failed',
      completedAt: 1200,
      errorStep: 'creatingAttestations',
      persistedSnapshot: JSON.stringify({ value: 'failure' }),
    })!
    expect(failed.line).toBe('Couldn’t attest. Publish again to start over.')
    expect(leavesWhenOpened(failed)).toBe(true)
  })

  test('one that was stopped doesn’t say by what: Stop and a closed tab save the same row (0350)', () => {
    expect(row({ status: 'interrupted', completedAt: 1200 })?.line).toBe(
      'Stopped before it finished. Publish again to finish it.',
    )
  })

  describe('by the tab that runs it (0304)', () => {
    const held = (over: Partial<PublishProcessRecord>, holder: 'here' | 'other-tab' | 'none') =>
      publishCardRun({ record: record(over), name: 'Letters', loadedAt: 1000, stepSince: () => 500, holder })

    test('this tab’s, or unknown, is live as before', () => {
      expect(held({}, 'here')).toMatchObject({ phase: 'live', step: 'Uploading' })
      expect(held({}, 'here')?.elsewhere).toBeUndefined()
    })

    test('another tab’s is live there', () => {
      expect(held({}, 'other-tab')).toMatchObject({ phase: 'live', elsewhere: true })
    })

    test('no tab’s, at any step, says to reload (0304)', () => {
      for (const value of [
        'creatingArweaveDataItems',
        'uploadingViaBundler',
        'creatingArweaveDataItemsPhase2',
        'creatingAttestations',
        'attestationFailureRecoverable',
      ]) {
        const row = held({ persistedSnapshot: JSON.stringify({ value }) }, 'none')
        expect(row).toMatchObject({ phase: 'stopped', line: NO_TAB_LINE.reload })
        expect(row?.step).toBeUndefined()
      }
    })
  })

  describe('waiting for the run’s wallet (Seed 0.8.4)', () => {
    const runAs = '0xAbCd000000000000000000000000000000001234'
    const attesting = JSON.stringify({ value: 'creatingAttestations', context: { address: runAs } })
    const waiting = (walletAddresses: ReadonlySet<string> | null | undefined, snapshot = attesting) =>
      publishCardRun({
        record: record({ persistedSnapshot: snapshot }),
        name: 'Letters',
        loadedAt: 1000,
        stepSince: () => 500,
        holder: 'none',
        walletAddresses,
      })

    test('with no wallet registered, it asks for the sign-in', () => {
      expect(waiting(null)).toMatchObject({ phase: 'stopped', line: NO_TAB_LINE.connect, waitsForWallet: true })
    })

    test('with another wallet, it names the run’s account', () => {
      const row = waiting(new Set(['0x9999000000000000000000000000000000009999']))
      expect(row).toMatchObject({ phase: 'stopped', waitsForWallet: true })
      expect(row?.line).toBe(NO_TAB_LINE.switchAccount(runAs))
      expect(row?.line).toContain('0xAbCd…1234')
    })

    test('with the run’s wallet, in any letter case, or unread, it says to reload', () => {
      expect(waiting(new Set([runAs.toLowerCase()]))?.line).toBe(NO_TAB_LINE.reload)
      expect(waiting(undefined)?.line).toBe(NO_TAB_LINE.reload)
      expect(waiting(new Set(), JSON.stringify({ value: 'creatingAttestations' }))?.line).toBe(NO_TAB_LINE.reload)
    })

    test('an upload waits for the wallet like any other step', () => {
      const uploading = JSON.stringify({ value: 'uploadingViaBundler', context: { address: runAs } })
      expect(waiting(null, uploading)?.line).toBe(NO_TAB_LINE.connect)
    })
  })
})

describe('a publish no tab runs, on the card (0295)', () => {
  const stopped = run({ key: 's', phase: 'stopped', step: undefined, line: NO_TAB_LINE.reload })

  test('isn’t live, and the card didn’t finish', () => {
    const card = cardModel([stopped], 0)!
    expect(card.label).toBe('Didn’t finish')
    expect(card.sentence).toBeNull()
    expect(card.rows[0]!.text).toBe(NO_TAB_LINE.reload)
  })

  test('offers no Reload for a run waiting for its wallet', () => {
    const waiting = run({ key: 'w', phase: 'stopped', step: undefined, line: NO_TAB_LINE.connect, waitsForWallet: true })
    expect(cardModel([waiting], 0)!.reload).toBe(false)
    expect(cardModel([waiting, stopped], 0)!.reload).toBe(true)
  })

  test('offers Reload when nothing here needs the tab', () => {
    expect(cardModel([stopped], 0)!.reload).toBe(true)
    expect(cardModel([stopped, run({ key: 'o', elsewhere: true })], 0)!.reload).toBe(true)
  })

  test('not while a run here needs the tab or the page', () => {
    const card = cardModel([stopped, run({ key: 'l' })], 0)!
    expect(card.reload).toBe(false)
    expect(card.label).toBe('Running')
    expect(card.sentence).toBe('Keep this tab open until this finishes.')
    expect(cardModel([stopped, run({ key: 'p', needs: 'page' })], 0)!.reload).toBe(false)
  })

  test('no Reload without one', () => {
    expect(cardModel([run({})], 0)!.reload).toBe(false)
  })
})

describe('an app run as a row, by the tab that holds it', () => {
  const row = (over: Partial<RunView>): RunView =>
    ({
      format: 1,
      id: 'r1',
      kind: 'feed-map-close',
      version: 1,
      status: 'running',
      claim: 1,
      scope: 's',
      subjects: [],
      input: { intent: 'save', records: [], publicationName: 'Field Notes', draftId: 'd1', pipelineId: null },
      createdAt: 0,
      updatedAt: 0,
      heldBy: 'here',
      ...over,
    }) as RunView

  test('the feed map’s closing write', () => {
    expect(feedMapCardRun(row({}), 0)!.elsewhere).toBe(false)
    expect(feedMapCardRun(row({ heldBy: 'other-tab' }), 0)!.elsewhere).toBe(true)
  })

  test('Add work is elsewhere only when no live link is this tab’s', () => {
    const link = (id: string, heldBy: RunView['heldBy']) =>
      row({ id, kind: 'add-work', input: { source: 'url' }, heldBy })
    expect(addWorkCardRun([link('a', 'other-tab'), link('b', 'other-tab')], 0)!.elsewhere).toBe(true)
    expect(addWorkCardRun([link('a', 'other-tab'), link('b', 'here')], 0)!.elsewhere).toBe(false)
  })
})
