import { describe, expect, test } from 'bun:test'
import { createLockTable, createRuns } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { crashMatrix, EffectLedger } from 'durable-runs/testing'
import type { FeedAutomationGrantResponse, FeedPipelineResponse, KeyToRemove } from '~/helpers/autoPublishApi'
import { ApiError } from '~/helpers/permapressApi'
import type { SupportRequestAction } from '~/helpers/supportRequestApi'
import {
  actionStates,
  createSupportRequestRun,
  oldKeyToRevoke,
  reconcileRemoval,
  reconcileRenew,
  removeOldKeys,
  turnFeedsOn,
  supportRequestCardRun,
  type SupportRequestDeps,
  type SupportRequestInput,
} from './supportRequestRun'

const words = (key: SupportRequestAction['key'], extra: Partial<SupportRequestAction> = {}): SupportRequestAction => ({
  key,
  title: key,
  sentence: '',
  verb: key,
  doing: `Doing ${key}`,
  finished: `Finished ${key}`,
  failed: `Couldn’t ${key}`,
  done: false,
  ...extra,
})

const FEEDS = [
  { pipelineId: 3, name: 'The Ledger' },
  { pipelineId: 4, name: 'Field Notes' },
]

const INPUT: SupportRequestInput = {
  requestId: 12,
  actions: [
    words('remove_old_key'),
    words('renew_automation'),
    words('turn_feeds_on', { feeds: FEEDS }),
    words('retry_failed', { runs: [{ pipelineId: 3, runId: 31 }, { pipelineId: 3, runId: 32 }] }),
    words('support_access_on'),
  ],
}

const SECRET = 'token-from-the-session'

/** A fake server: an action is done once its effect landed, as the server's checks see it. */
function world(ledger: EffectLedger, over: Partial<SupportRequestDeps> = {}): SupportRequestDeps {
  const isDone = (key: string) => ledger.happened(key)
  return {
    removeOldKeys: async (token) => {
      expect(token).toBe(SECRET)
      if (!ledger.happened('remove_old_key')) ledger.hit('remove_old_key', 'removed')
    },
    renew: async (token) => {
      expect(token).toBe(SECRET)
      ledger.hit('renew_automation', 'grant')
      return { oldKeyRemoved: true }
    },
    turnFeedsOn: async (_token, feeds) => {
      if (!ledger.happened('turn_feeds_on')) ledger.hit('turn_feeds_on', feeds.map((feed) => feed.pipelineId).join(','))
    },
    retry: async (_token, runs) => {
      if (!ledger.happened('retry_failed')) ledger.hit('retry_failed', runs.map((run) => run.runId).join(','))
    },
    supportAccessOn: async () => {
      if (!ledger.happened('support_access_on')) ledger.hit('support_access_on', 'on')
    },
    report: async (_token, _id, key, outcome) => ({
      done: outcome.ok && isDone(key),
      requestDone: INPUT.actions.every((action) => isDone(action.key)),
    }),
    actionDone: async (_token, _id, key) => isDone(key),
    ...over,
  }
}

const resources = { session: () => SECRET, wallet: () => ({ address: '0xabc' }) }

function engine(deps: SupportRequestDeps, overrides: Partial<Parameters<typeof createRuns>[0]> = {}) {
  return createRuns({
    store: memoryStore(),
    definitions: [createSupportRequestRun(deps)],
    resources,
    bus: null,
    locks: createLockTable().locksFor('tab'),
    ...overrides,
  })
}

describe('a support request’s one press', () => {
  test('does each action once, in order, and ends with the request done', async () => {
    const ledger = new EffectLedger()
    const runs = engine(world(ledger))
    const { id } = await runs.start('support-request', INPUT, { dedupeKey: '12' })
    const end = await runs.wait(id, { ended: true })
    expect(end.status).toBe('completed')
    expect(end.output).toEqual({ requestDone: true })
    expect(ledger.steps()).toEqual([
      'remove_old_key',
      'renew_automation',
      'turn_feeds_on',
      'retry_failed',
      'support_access_on',
    ])
    expect(JSON.stringify(await runs.get(id))).not.toContain(SECRET)
    runs.close()
  })

  test('a second press attaches to the run already going', async () => {
    const runs = engine(world(new EffectLedger()))
    const first = await runs.start('support-request', INPUT, { dedupeKey: '12' })
    const second = await runs.start('support-request', INPUT, { dedupeKey: '12' })
    expect(second.id).toBe(first.id)
    await runs.wait(first.id, { ended: true })
    runs.close()
  })

  test('a crash at any write reconnects once and ends done', async () => {
    const cases = await crashMatrix<SupportRequestInput>({
      definition: (ledger) => createSupportRequestRun(world(ledger)),
      input: INPUT,
      resources,
      exactlyOnce: ['remove_old_key', 'renew_automation', 'turn_feeds_on'],
      redactKeys: ['token'],
    })
    expect(cases.length).toBeGreaterThanOrEqual(20)
  })

  test('an action the server can’t see done fails, and Try again carries on from it', async () => {
    const ledger = new EffectLedger()
    const deps = world(ledger)
    let broken = true
    const reports: { key: string; ok: boolean }[] = []
    const runs = engine({
      ...deps,
      retry: async (token, list) => {
        if (broken) throw new Error('Couldn’t reach the server.')
        await deps.retry(token, list)
      },
      report: async (token, id, key, outcome) => {
        reports.push({ key, ok: outcome.ok })
        return deps.report(token, id, key, outcome)
      },
    })
    const { id } = await runs.start('support-request', INPUT, { dedupeKey: '12' })
    const failed = await runs.wait(id, { ended: true })
    expect(failed.status).toBe('failed')
    expect(failed.failedStep).toBe('retry_failed')
    // Staff see the failure on the request.
    expect(reports).toContainEqual({ key: 'retry_failed', ok: false })
    broken = false
    await runs.settled()
    await runs.retry(id)
    await runs.settled()
    expect((await runs.get(id))?.run.status).toBe('completed')
    expect(ledger.count('renew_automation')).toBe(1)
    runs.close()
  })

  test('a report the server doesn’t back up fails the step', async () => {
    const runs = engine(world(new EffectLedger(), { report: async () => ({ done: false, requestDone: false }) }))
    const { id } = await runs.start('support-request', { ...INPUT, actions: [words('support_access_on')] })
    const end = await runs.wait(id, { ended: true })
    expect(end.status).toBe('failed')
    expect(end.error?.message).toContain('can’t see it done yet')
    runs.close()
  })

  test('reconnecting waits for an account, and carries on when one connects', async () => {
    const ledger = new EffectLedger()
    let wallet: { address: string } | null = null
    const runs = engine(world(ledger), { resources: { ...resources, wallet: () => wallet } })
    const { id } = await runs.start('support-request', INPUT)
    expect((await runs.wait(id)).waitingFor).toBe('wallet')
    expect(ledger.steps()).toEqual([])
    wallet = { address: '0xabc' }
    await runs.settled()
    await runs.nudge('wallet')
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    runs.close()
  })

  test('removing the old key waits for an account too', async () => {
    const ledger = new EffectLedger()
    let wallet: { address: string } | null = null
    const runs = engine(world(ledger), { resources: { ...resources, wallet: () => wallet } })
    const { id } = await runs.start('support-request', { ...INPUT, actions: [words('remove_old_key')] })
    expect((await runs.wait(id)).waitingFor).toBe('wallet')
    expect(ledger.steps()).toEqual([])
    wallet = { address: '0xabc' }
    await runs.settled()
    await runs.nudge('wallet')
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    expect(ledger.steps()).toEqual(['remove_old_key'])
    runs.close()
  })

  test('a feed that fails to turn on fails the step with its name, and reports it', async () => {
    const reports: { key: string; ok: boolean; error?: string }[] = []
    const deps = world(new EffectLedger())
    const runs = engine({
      ...deps,
      turnFeedsOn: async () => {
        throw new Error('Field Notes: Couldn’t read the feed: it answered 503.')
      },
      report: async (token, id, key, outcome) => {
        reports.push({ key, ...outcome })
        return deps.report(token, id, key, outcome)
      },
    })
    const { id } = await runs.start('support-request', INPUT)
    const end = await runs.wait(id, { ended: true })
    expect(end.status).toBe('failed')
    expect(end.failedStep).toBe('turn_feeds_on')
    expect(end.error?.message).toContain('Field Notes')
    expect(reports).toContainEqual({
      key: 'turn_feeds_on',
      ok: false,
      error: 'Field Notes: Couldn’t read the feed: it answered 503.',
    })
    runs.close()
  })

  test('without reconnecting, no account is needed', async () => {
    const runs = engine(world(new EffectLedger()), { resources: { ...resources, wallet: () => null } })
    const { id } = await runs.start('support-request', { ...INPUT, actions: [words('support_access_on')] })
    expect((await runs.wait(id, { ended: true })).status).toBe('completed')
    runs.close()
  })
})

describe('reconciling a reconnect', () => {
  const ask = (answer: () => Promise<boolean | null>) => reconcileRenew(SECRET, 12, { actionDone: answer })

  test('done on the server has happened', async () => {
    expect((await ask(async () => true)).happened).toBe(true)
  })

  test('not done runs again', async () => {
    expect(await ask(async () => false)).toEqual({ happened: false })
  })

  test('no answer is never repeated: enrolling twice adds a key', async () => {
    expect(await ask(async () => null)).toEqual({ happened: 'unknown' })
    expect(
      await ask(async () => {
        throw new Error('offline')
      }),
    ).toEqual({ happened: 'unknown' })
  })
})

describe('reconciling a removal', () => {
  const ask = (answer: () => Promise<boolean | null>) => reconcileRemoval(SECRET, 12, { actionDone: answer })

  test('done on the server has happened', async () => {
    expect((await ask(async () => true)).happened).toBe(true)
  })

  test('anything else repeats: the repeat reads the open records again, so a landed one isn’t asked for', async () => {
    expect(await ask(async () => false)).toEqual({ happened: false })
    expect(await ask(async () => null)).toEqual({ happened: false })
    expect(
      await ask(async () => {
        throw new Error('offline')
      }),
    ).toEqual({ happened: false })
  })
})

const key = (id: number): KeyToRemove => ({
  id,
  managedAddress: '0xmanaged',
  sessionKeyAddress: `0xkey${id}`,
  authorizationUid: `0xauth${id}`,
  expiresAt: null,
  checked: true,
})

describe('removing the old key', () => {
  function api(keys: KeyToRemove[], check: (id: number) => Promise<{ closed: boolean }>, revoke = async () => {}) {
    const revoked: number[] = []
    return {
      revoked,
      api: {
        list: async (token: string) => {
          expect(token).toBe(SECRET)
          return keys
        },
        revoke: async (k: KeyToRemove) => {
          revoked.push(k.id)
          await revoke()
        },
        check: async (_token: string, id: number) => check(id),
      },
    }
  }

  test('removes every key the API lists now, each checked', async () => {
    const { api: a, revoked } = api([key(1), key(2)], async () => ({ closed: true }))
    await removeOldKeys(SECRET, a)
    expect(revoked).toEqual([1, 2])
  })

  test('a key already gone needs nothing: none listed, or the check finds it gone after a failed wallet step', async () => {
    const none = api([], async () => ({ closed: false }))
    await removeOldKeys(SECRET, none.api)
    expect(none.revoked).toEqual([])

    const gone = api([key(1)], async () => ({ closed: true }), async () => {
      throw new Error('Key not installed')
    })
    await removeOldKeys(SECRET, gone.api)
    expect(gone.revoked).toEqual([1])
  })

  test('a key still on the account fails the step', async () => {
    const { api: a } = api([key(1)], async () => ({ closed: false }))
    await expect(removeOldKeys(SECRET, a)).rejects.toThrow('the key is still on your account')
  })

  test('a check that can’t read the chain fails with the band’s line', async () => {
    const { api: a } = api([key(1), key(2)], async () => {
      throw new ApiError('Chain unavailable', 503)
    })
    await expect(removeOldKeys(SECRET, a)).rejects.toThrow(
      'Your wallet removed the key. PermaPress will confirm it the next time you open the app.',
    )
  })
})

describe('the key a reconnect replaced', () => {
  const grant = (over: Partial<FeedAutomationGrantResponse>): FeedAutomationGrantResponse => ({
    managedAddress: '0xmanaged',
    sessionKeyAddress: '0xold',
    authorizationUid: '0xauth',
    status: 'active',
    needsEnroll: false,
    ...over,
  })

  test('an expired or old-executor key is removed once a new one replaced it', () => {
    expect(oldKeyToRevoke(grant({ status: 'expired' }), { sessionKeyAddress: '0xnew' })).toEqual({
      managedAddress: '0xmanaged',
      sessionKeyAddress: '0xold',
      authorizationUid: '0xauth',
    })
  })

  test('an exposed key is skipped: remove_old_key or the band takes it off', () => {
    expect(oldKeyToRevoke(grant({ status: 'revoked' }), { sessionKeyAddress: '0xnew' })).toBeNull()
  })

  test('nothing to remove when the key didn’t change or there was no grant', () => {
    expect(oldKeyToRevoke(grant({}), { sessionKeyAddress: '0xOLD' })).toBeNull()
    expect(oldKeyToRevoke(null, { sessionKeyAddress: '0xnew' })).toBeNull()
    expect(oldKeyToRevoke(grant({ authorizationUid: null }), { sessionKeyAddress: '0xnew' })).toBeNull()
  })
})

describe('turning the feeds back on', () => {
  const pipeline = (id: number, enabled: boolean) => ({ id, enabled }) as FeedPipelineResponse

  function api(stored: Record<number, FeedPipelineResponse | null>, fail: Record<number, Error> = {}) {
    const turnedOn: number[] = []
    return {
      turnedOn,
      api: {
        get: async (_token: string, id: number) => stored[id] ?? null,
        turnOn: async (_token: string, p: FeedPipelineResponse) => {
          if (fail[p.id]) throw fail[p.id]
          turnedOn.push(p.id)
        },
      },
    }
  }

  test('turns on each feed that is off', async () => {
    const { api: a, turnedOn } = api({ 3: pipeline(3, false), 4: pipeline(4, false) })
    await turnFeedsOn(SECRET, FEEDS, a)
    expect(turnedOn).toEqual([3, 4])
  })

  test('a feed already on, or deleted, is skipped', async () => {
    const { api: a, turnedOn } = api({ 3: pipeline(3, true), 4: null })
    await turnFeedsOn(SECRET, FEEDS, a)
    expect(turnedOn).toEqual([])

    const raced = api({ 3: pipeline(3, false), 4: pipeline(4, false) }, { 3: new ApiError('Not found', 404) })
    await turnFeedsOn(SECRET, FEEDS, raced.api)
    expect(raced.turnedOn).toEqual([4])
  })

  test('a 502 on the second feed fails with its name, and the first stays on', async () => {
    const { api: a, turnedOn } = api(
      { 3: pipeline(3, false), 4: pipeline(4, false) },
      { 4: new ApiError('Couldn’t read the feed: it answered 404.', 502) },
    )
    await expect(turnFeedsOn(SECRET, FEEDS, a)).rejects.toThrow('Field Notes: Couldn’t read the feed: it answered 404.')
    expect(turnedOn).toEqual([3])
  })
})

describe('what the screens show', () => {
  const row = (over: Record<string, unknown>) =>
    ({
      id: 'r1',
      kind: 'support-request',
      status: 'running',
      input: INPUT,
      createdAt: 1,
      updatedAt: 2,
      currentStep: { key: 'retry_failed', attempt: 1, startedAt: 2 },
      ...over,
    }) as never

  test('the card names the action in progress', () => {
    expect(supportRequestCardRun(row({}), 0)).toMatchObject({
      name: 'Support request',
      phase: 'live',
      step: 'Doing retry_failed',
      needs: 'tab',
    })
  })

  test('the card says which action failed', () => {
    expect(supportRequestCardRun(row({ status: 'failed', currentStep: null, failedStep: 'retry_failed' }), 0)).toMatchObject({
      phase: 'failed',
      line: 'Couldn’t retry_failed',
    })
  })

  test('the card says when another tab holds the run', () => {
    expect(supportRequestCardRun(row({ heldBy: 'other-tab' }), 0)?.elsewhere).toBe(true)
    expect(supportRequestCardRun(row({ heldBy: 'here' }), 0)?.elsewhere).toBe(false)
  })

  test('the card keeps an ended run only for the page load it ended in', () => {
    expect(supportRequestCardRun(row({ status: 'completed', updatedAt: 5 }), 10)).toBeNull()
    expect(supportRequestCardRun(row({ status: 'running', updatedAt: 5 }), 10)).not.toBeNull()
  })

  test('the modal’s rows: before, at and after the step in progress', () => {
    expect(actionStates(row({}), INPUT.actions)).toEqual({
      remove_old_key: 'done',
      renew_automation: 'done',
      turn_feeds_on: 'done',
      retry_failed: 'running',
      support_access_on: 'waiting',
    })
    expect(actionStates(row({ status: 'failed', currentStep: null, failedStep: 'retry_failed' }), INPUT.actions)).toEqual({
      remove_old_key: 'done',
      renew_automation: 'done',
      turn_feeds_on: 'done',
      retry_failed: 'failed',
      support_access_on: 'waiting',
    })
    expect(actionStates(null, [words('renew_automation', { done: true }), words('support_access_on')])).toEqual({
      renew_automation: 'done',
      support_access_on: 'waiting',
    })
  })

  test('waiting for an account: what is done stays done, and the next action waits', async () => {
    const actions = [words('support_access_on'), words('renew_automation'), words('retry_failed')]
    const runs = engine(world(new EffectLedger()), { resources: { ...resources, wallet: () => null } })
    const { id } = await runs.start('support-request', { ...INPUT, actions })
    expect((await runs.wait(id)).waitingFor).toBe('wallet')
    const [view] = await runs.list()
    expect(actionStates(view!, actions)).toEqual({
      support_access_on: 'done',
      renew_automation: 'running',
      retry_failed: 'waiting',
    })
    runs.close()
  })

  test('a reconnect nobody can confirm fails its own row', async () => {
    const store = memoryStore()
    // Left open mid-step: each engine has its own locks, so to the second one this tab is gone.
    const closedTab = engine(world(new EffectLedger(), { renew: () => new Promise(() => {}) }), { store })
    const { id } = await closedTab.start('support-request', INPUT)
    while ((await closedTab.get(id))?.run.currentStep?.key !== 'renew_automation') await Bun.sleep(5)
    const runs = engine(world(new EffectLedger(), { actionDone: async () => null }), { store })
    await runs.sweep()
    expect((await runs.wait(id)).waitingFor).toBe('answer')
    const [view] = await runs.list()
    expect(actionStates(view!, INPUT.actions)).toEqual({
      remove_old_key: 'done',
      renew_automation: 'failed',
      turn_feeds_on: 'waiting',
      retry_failed: 'waiting',
      support_access_on: 'waiting',
    })
    runs.close()
  })

  test('between two steps, finished actions stay done', () => {
    const steps = [{ key: 'remove_old_key', status: 'completed', attempt: 1, startedAt: 1 }]
    expect(actionStates(row({ currentStep: null, steps }), INPUT.actions)).toMatchObject({
      remove_old_key: 'done',
      renew_automation: 'running',
      turn_feeds_on: 'waiting',
    })
  })
})
