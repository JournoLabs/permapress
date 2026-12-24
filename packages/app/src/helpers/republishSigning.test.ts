// The approval confirm's steps (UX §5, calls 5 and 6): title, sign, check, approve.
process.env.TZ = 'UTC'
import { expect, test } from 'bun:test'
import { RepublishRefusal } from './republishApi'
import {
  approvalBody,
  backgroundSession,
  canResend,
  initialSigning,
  needsTitlePublish,
  pressPlan,
  runApproval,
  runTitleStep,
  signingReducer,
  signingVerb,
  type SigningState,
} from './republishSigning'
import { refusalSentence } from './republishView'
import { batch, candidate, migration } from './republishTestData'

const WALLET = '0xAbCdEf0123456789aBcDeF0123456789AbCdEf01'
const at = (hm: string) => new Date(`2026-12-10T${hm}:00Z`)
const signed = (): SigningState =>
  signingReducer(signingReducer(initialSigning(batch()), { type: 'pressed', needsTitle: false }), {
    type: 'signed',
    signature: '0xsig',
    message: batch().message,
    issuedAt: batch().issuedAt,
  })

test('a fresh confirm publishes, and pressing it asks the wallet', () => {
  const s = initialSigning(batch())
  expect(signingVerb(s, at('14:35'))).toBe('Publish 88 posts')
  expect(pressPlan(s, { now: at('14:35'), needsTitle: false, connected: WALLET, wallet: WALLET })).toEqual({ kind: 'sign', fresh: false })
  expect(signed()).toMatchObject({ step: 'check', signature: '0xsig' })
})

test('list_changed asks for a fresh signature and lists what changed', () => {
  const e = new RepublishRefusal('The list changed', 409, 'list_changed', {
    count: 89,
    listHash: 'f'.repeat(64),
    added: [3],
    removed: [],
  })
  const s = signingReducer(signed(), { type: 'refused', error: e, candidates: [candidate(1), candidate(3, { title: 'Field day' })] })
  expect(s.step).toBe('sign')
  expect(s.signature).toBeUndefined()
  expect(s.changed?.count).toBe(89)
  expect(s.changed?.added.map((c) => c.title)).toEqual(['Field day'])
  expect(s.changed?.removed).toEqual([])
  expect(signingVerb(s, at('14:35'))).toBe('Sign 89 posts')
  expect(refusalSentence(e, migration(), { batch: s.batch })).toBe(
    "The list changed before it was approved. It's 89 posts now, not 88. Nothing was approved.",
  )
  // The new batch is read; its list is the one signed next, and the change stays shown.
  const next = signingReducer(s, { type: 'batch', batch: batch({ count: 89, listHash: 'f'.repeat(64), issuedAt: '2026-12-10T14:36:00Z' }) })
  expect(next.batch.count).toBe(89)
  expect(next.issuedAt).toBe('2026-12-10T14:36:00Z')
  expect(signingVerb(next, at('14:37'))).toBe('Sign 89 posts')
  expect(pressPlan(next, { now: at('14:37'), needsTitle: false, connected: WALLET, wallet: WALLET })).toEqual({ kind: 'sign', fresh: true })
  // The title step comes first and hands the same need on.
  expect(pressPlan(next, { now: at('14:37'), needsTitle: true, connected: WALLET, wallet: WALLET })).toEqual({ kind: 'title', fresh: true })
})

test('link_gone keeps the signature for 30 minutes from Issued, then asks again', () => {
  const e = new RepublishRefusal('gone', 409, 'link_gone', {})
  const s = signingReducer(signed(), { type: 'refused', error: e })
  expect(s).toMatchObject({ step: 'check', signature: '0xsig' })
  // Issued 14:31:07: the signature counts until 15:01:07.
  expect(canResend(s, at('15:01'))).toBe(true)
  expect(signingVerb(s, at('15:01'))).toBe('Check and approve')
  expect(pressPlan(s, { now: at('15:01'), needsTitle: false, connected: WALLET, wallet: WALLET })).toEqual({ kind: 'resend' })
  expect(canResend(s, at('15:02'))).toBe(false)
  expect(signingVerb(s, at('15:02'))).toBe('Sign and approve')
  expect(pressPlan(s, { now: at('15:02'), needsTitle: false, connected: WALLET, wallet: WALLET })).toEqual({ kind: 'sign', fresh: false })
  expect(refusalSentence(e, migration())).toBe(
    "The link to your PermaPress page isn't on ghost.test any more. Put it back, then approve.",
  )
})

test('link_unchecked keeps the signature like link_gone', () => {
  const e = new RepublishRefusal('busy', 503, 'link_unchecked', {})
  const s = signingReducer(signed(), { type: 'refused', error: e })
  expect(s).toMatchObject({ step: 'check', signature: '0xsig' })
  expect(signingVerb(s, at('14:40'))).toBe('Check and approve')
  // A newer read of the same list doesn't move the deadline: it is the kept signature's.
  const reread = signingReducer(s, { type: 'batch', batch: batch({ issuedAt: '2026-12-10T14:40:00Z' }) })
  expect(refusalSentence(e, migration(), { batch: reread.batch, issuedAt: reread.issuedAt })).toBe(
    "ghost.test didn't answer in time. Your signature works until 3:01 pm.",
  )
})

test('signature_expired drops the signature', () => {
  const s = signingReducer(signed(), { type: 'refused', error: new RepublishRefusal('old', 400, 'signature_expired', {}) })
  expect(s.signature).toBeUndefined()
  expect(signingVerb(s, at('14:35'))).toBe('Sign and approve')
})

test('wrong signer never prompts', () => {
  const s = initialSigning(batch())
  const other = '0x1111111111111111111111111111111111111111'
  expect(pressPlan(s, { now: at('14:35'), needsTitle: true, connected: other, wallet: WALLET })).toEqual({
    kind: 'switch',
    sentence: 'Switch to 0xAbCd…Ef01 in your wallet to sign.',
  })
  // The same address in another case is the same wallet.
  expect(pressPlan(s, { now: at('14:35'), needsTitle: false, connected: WALLET.toLowerCase(), wallet: WALLET }).kind).toBe('sign')
  // No connected account is the same: nothing to prompt.
  expect(pressPlan(s, { now: at('14:35'), needsTitle: false, connected: null, wallet: WALLET }).kind).toBe('switch')
  const refused = signingReducer(signed(), {
    type: 'refused',
    error: new RepublishRefusal('wrong', 400, 'wrong_signer', {}),
  })
  expect(refused).toMatchObject({ step: 'idle', signature: undefined })
  expect(refusalSentence(refused.refusal!, migration(), { wallet: WALLET })).toBe(
    'Switch to 0xAbCd…Ef01 in your wallet to sign.',
  )
})

test('declining in the wallet approves nothing and brings the verb back', () => {
  const s = signingReducer(signingReducer(initialSigning(batch()), { type: 'pressed', needsTitle: false }), {
    type: 'declined',
  })
  expect(s).toMatchObject({ step: 'idle', note: "You didn't sign. Nothing was approved." })
  expect(signingVerb(s, at('14:35'))).toBe('Publish 88 posts')
})

test('approve twice is one approval', () => {
  // The answer to the first send never arrived; the same press resends, and the server answers
  // 200 with the approval it already made.
  const first = signed()
  const again = signingReducer(first, { type: 'approved', created: false })
  expect(again).toMatchObject({ step: 'done', refusal: undefined })
  expect(signingReducer(first, { type: 'approved', created: true }).step).toBe('done')
})

test('a title already set to the choice skips the title step', () => {
  expect(needsTitlePublish('source', 'publication')).toBe(true)
  expect(needsTitlePublish('source', 'source')).toBe(false)
  expect(needsTitlePublish('publication', 'publication')).toBe(false)
  const titled = signingReducer(initialSigning(batch()), { type: 'pressed', needsTitle: true })
  expect(titled.step).toBe('title')
  expect(signingReducer(titled, { type: 'title-published' }).step).toBe('sign')
  // Signing declined after the title was published: the next press starts at signing.
  const declined = signingReducer(signingReducer(titled, { type: 'title-published' }), { type: 'declined' })
  expect(pressPlan(declined, { now: at('14:35'), needsTitle: needsTitlePublish('source', 'source'), connected: WALLET, wallet: WALLET })).toEqual({
    kind: 'sign',
    fresh: false,
  })
  expect(signingReducer(declined, { type: 'pressed', needsTitle: false }).step).toBe('sign')
})

test('a resend sends the message it signed, even after a newer read of the same list', () => {
  const first = signed()
  const reread = signingReducer(first, {
    type: 'batch',
    batch: batch({ message: 'PermaPress: publish 88 posts\n\nIssued: 2026-12-10T14:40:00Z\n', issuedAt: '2026-12-10T14:40:00Z' }),
  })
  expect(approvalBody(reread)).toEqual({
    expectedCount: 88,
    listHash: batch().listHash,
    message: batch().message,
    signature: '0xsig',
  })
  // A different list drops the signature, and the body is the new batch's to sign.
  const changed = signingReducer(first, { type: 'batch', batch: batch({ listHash: 'e'.repeat(64) }) })
  expect(changed.signature).toBeUndefined()
  expect(approvalBody(changed)).toBeNull()
})

test('with no wallet known the press says which wallet without an empty address', () => {
  const s = initialSigning(batch())
  expect(pressPlan(s, { now: at('14:35'), needsTitle: false, connected: WALLET, wallet: null })).toEqual({
    kind: 'switch',
    sentence: 'Switch to the wallet you signed in with.',
  })
})

test("background reads never prompt once the Re-publish's wallet is known", () => {
  const other = '0x1111111111111111111111111111111111111111'
  // First read: the page needs a session, so it may ask.
  expect(backgroundSession(null, null, null)).toEqual({ kind: 'ensure' })
  expect(backgroundSession('jwt', WALLET.toLowerCase(), WALLET)).toEqual({ kind: 'token', token: 'jwt' })
  // The account switched: no token, or the new account's, and nothing prompts it.
  expect(backgroundSession(null, null, WALLET)).toEqual({ kind: 'skip' })
  expect(backgroundSession('jwt-b', other, WALLET)).toEqual({ kind: 'skip' })
})

const titleDeps = (over: Partial<Parameters<typeof runTitleStep>[1]> = {}) => {
  const calls: string[] = []
  return {
    calls,
    deps: {
      otherEdits: async () => {
        calls.push('edits')
        return [] as string[]
      },
      save: async () => {
        calls.push('save')
        return null as string | null
      },
      publish: async () => {
        calls.push('publish')
      },
      ...over,
    },
  }
}

test('the title step saves the home, waits for it, then publishes', async () => {
  const { calls, deps } = titleDeps()
  await runTitleStep('Field Notes', deps)
  expect(calls).toEqual(['edits', 'save', 'publish'])
})

test('a refused save stops the title step before anything publishes', async () => {
  const { calls, deps } = titleDeps()
  const refused = 'Couldn’t save that: the wallet you’re signed in with doesn’t own this. Nothing was saved.'
  deps.save = async () => {
    calls.push('save')
    return refused
  }
  await expect(runTitleStep('Field Notes', deps)).rejects.toThrow(refused)
  expect(calls).toEqual(['edits', 'save'])
})

test("the title step refuses a title with other unpublished edits, and saves nothing", async () => {
  const { calls, deps } = titleDeps()
  deps.otherEdits = async () => {
    calls.push('edits')
    return ['description', 'canonicalHome']
  }
  await expect(runTitleStep('Field Notes', deps)).rejects.toThrow(
    'Field Notes has edits you haven’t published. Publish them from its page first, then publish these posts.',
  )
  expect(calls).toEqual(['edits'])
  // An unpublished home alone is this step's own edit.
  const own = titleDeps({ otherEdits: async () => ['canonicalHome'] })
  await runTitleStep('Field Notes', own.deps)
  expect(own.calls).toEqual(['save', 'publish'])
})

/** A run of the steps against a server whose batch is issued when it is read. */
function approval(start: SigningState, over: Partial<Parameters<typeof runApproval>[1]> = {}, clock = { now: at('14:35') }) {
  const calls: string[] = []
  const state = { current: start }
  const fresh = () =>
    batch({
      message: `Issued: ${clock.now.toISOString().replace('.000', '')}`,
      issuedAt: clock.now.toISOString().replace('.000', ''),
    })
  const deps: Parameters<typeof runApproval>[1] = {
    now: () => clock.now,
    connected: WALLET,
    wallet: WALLET,
    needsTitle: false,
    candidates: [],
    dispatch: (action) => {
      state.current = signingReducer(state.current, action)
    },
    signIn: async () => void calls.push('signIn'),
    enroll: async () => void calls.push('enroll'),
    publishTitle: async () => void calls.push('title'),
    readApproval: async () => {
      calls.push('read')
      return fresh()
    },
    signMessage: async (message) => {
      calls.push(`sign ${message.match(/Issued: (\S+)/)![1]}`)
      return '0xnew'
    },
    approve: async (body) => {
      calls.push(`approve ${body.signature}`)
      return { created: true }
    },
    ...over,
  }
  return { calls, state, clock, run: () => runApproval(state.current, deps) }
}
const refuse = (state: SigningState, code: string, extra = {}) =>
  signingReducer(state, { type: 'refused', error: new RepublishRefusal(code, 409, code, extra) })

test('the ordinary approval asks for one signature, over the list shown', async () => {
  const a = approval(initialSigning(batch()))
  expect(await a.run()).toEqual({ approved: true })
  expect(a.calls).toEqual(['signIn', 'sign 2026-12-10T14:31:07Z', 'approve 0xnew'])
  expect(a.state.current).toMatchObject({ step: 'done', created: true })
})

test('an expired signature is replaced by one over a fresh batch, whatever is awaited first', async () => {
  for (const wait of [0, 5]) {
    const a = approval(refuse(signed(), 'signature_expired'), {
      signIn: () => new Promise((done) => (wait ? setTimeout(done, wait) : done())),
    })
    await a.run()
    expect(a.calls).toEqual(['read', 'sign 2026-12-10T14:35:00Z', 'approve 0xnew'])
  }
})

test('a confirm left open past 30 minutes reads the batch again before the wallet is asked', async () => {
  const a = approval(initialSigning(batch()), {}, { now: at('15:10') })
  await a.run()
  expect(a.calls).toEqual(['signIn', 'read', 'sign 2026-12-10T15:10:00Z', 'approve 0xnew'])
})

test('a batch that expires while the title publishes is read again', async () => {
  const clock = { now: at('14:50') }
  const a = approval(
    initialSigning(batch()),
    {
      needsTitle: true,
      publishTitle: async () => {
        clock.now = at('15:05')
      },
    },
    clock,
  )
  await a.run()
  expect(a.calls).toEqual(['signIn', 'read', 'sign 2026-12-10T15:05:00Z', 'approve 0xnew'])
})

test('a reread that finds another list says so and signs nothing', async () => {
  const a = approval(
    initialSigning(batch()),
    {
      candidates: [candidate(3, { title: 'Field day' })],
      readApproval: async () => batch({ count: 89, listHash: 'f'.repeat(64), candidateIds: [1, 2, 3], issuedAt: '2026-12-10T15:10:00Z' }),
    },
    { now: at('15:10') },
  )
  expect(await a.run()).toEqual({ approved: false })
  expect(a.calls).toEqual(['signIn'])
  expect(a.state.current.refusal?.code).toBe('list_changed')
  expect(a.state.current.changed).toMatchObject({ count: 89, added: [{ id: 3 }], removed: [] })
  expect(signingVerb(a.state.current, at('15:10'))).toBe('Sign 89 posts')
})

test('the key is set up once: a later press reads that it is active', async () => {
  let approvals = 0
  const a = approval(initialSigning(batch({ blockers: ['grant_inactive'] })), {
    approve: async () => {
      if (approvals++ === 0) throw new RepublishRefusal('busy', 503, 'link_unchecked', {})
      return { created: true }
    },
  })
  await a.run()
  expect(a.calls).toEqual(['signIn', 'enroll', 'read', 'sign 2026-12-10T14:35:00Z'])
  a.calls.length = 0
  await a.run()
  expect(a.calls).toEqual(['signIn'])
  expect(a.state.current.step).toBe('done')
})

test('a grant_inactive refusal sets the key up on the next press, and the kept signature is sent', async () => {
  const a = approval(refuse(signed(), 'grant_inactive'))
  await a.run()
  expect(a.calls).toEqual(['signIn', 'enroll', 'read', 'approve 0xsig'])
})

test('a kept signature that runs out before it is sent is signed again', async () => {
  const clock = { now: at('15:00') }
  const a = approval(
    refuse(signed(), 'link_gone'),
    {
      signIn: async () => {
        clock.now = at('15:03')
      },
    },
    clock,
  )
  await a.run()
  expect(a.calls).toEqual(['read', 'sign 2026-12-10T15:03:00Z', 'approve 0xnew'])
})

test('another wallet connected runs no step', async () => {
  const a = approval(initialSigning(batch()), { connected: null })
  expect(await a.run()).toEqual({ approved: false, switchTo: 'Switch to 0xAbCd…Ef01 in your wallet to sign.' })
  expect(a.calls).toEqual([])
  expect(a.state.current.step).toBe('idle')
})

test('a declined signature and a failed step end the run with the verb back', async () => {
  const declined = approval(initialSigning(batch()), {
    signMessage: async () => {
      throw Object.assign(new Error('User rejected the request.'), { code: 4001 })
    },
  })
  expect(await declined.run()).toEqual({ approved: false })
  expect(declined.state.current).toMatchObject({ step: 'idle', note: "You didn't sign. Nothing was approved." })
  const failed = approval(initialSigning(batch()), {
    needsTitle: true,
    publishTitle: async () => {
      throw new Error('No funds')
    },
  })
  await failed.run()
  expect(failed.calls).toEqual(['signIn'])
  expect(failed.state.current).toMatchObject({ step: 'idle', note: 'No funds' })
})
