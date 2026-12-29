// The contributor's page (0348): what each state of a claim link says and offers.
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createLockTable, createRuns } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { createStandInClaimRun, MISSING_KEY, STAND_IN_CLAIM_KIND, type ClaimRunDeps, type ClaimRunInput } from '~/claim/claimRun'
import type { ClaimLinkState } from '~/claim/standInClaims'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (fn: () => void) => setTimeout(fn, 0),
  cancelAnimationFrame: clearTimeout,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const uid = (n: string) => `0x${n.repeat(64)}`
const [ASK, STAND_IN, JANE, KEPT, NEW] = [uid('a'), uid('1'), uid('6'), uid('4'), uid('7')]
const KEY = `0x${'17'.repeat(32)}`
const ME = `0x${'0b'.repeat(20)}`
const STRANGER = `0x${'0c'.repeat(20)}`

let link: ClaimLinkState | Error
let account: { status: string; address?: string }
let owned: { uid: string; name: string; keptFor?: string }[] = []
let flagsOff: string[] = []
/** The publication is still published. */
let kept = true
let postReads = 0
let gate = { gateEnabled: false, unlocked: true }
let identitiesDown = false
let identitiesHeld: Promise<void> | null = null
const did: string[] = []
/** What the run's world does; each test may hold or break a step. */
let runDeps: ClaimRunDeps
let runs: ReturnType<typeof createRuns>

const OPEN: ClaimLinkState = { kind: 'open', standInUid: STAND_IN, ownerAddress: STRANGER }
const claimed = (attester = ME): ClaimLinkState => ({
  kind: 'claimed',
  standInUid: STAND_IN,
  identityUid: JANE,
  claimUid: uid('c'),
  attester,
})

const BYLINE = {
  name: 'Jane Doe',
  publicationName: 'Saltline Press',
  accent: '#445566',
  posts: [
    { uid: uid('8'), title: 'Low tide at the old cannery', date: '3 Oct 2026', path: '/p/low-tide' },
    { uid: uid('9'), title: 'The last ferry', date: '9 Oct 2026', path: '/p/ferry' },
  ],
}

mock.module('~/claim/standInClaims', () => ({
  readClaimLink: async () => {
    if (link instanceof Error) throw link
    return link
  },
  giveBack: async (claimUid: string) => {
    did.push(`give back ${claimUid}`)
    link = { kind: 'givenBack', standInUid: STAND_IN, attester: ME }
  },
}))
mock.module('~/claim/keptByline', () => ({
  readKeptByline: async () => {
    postReads += 1
    return kept ? BYLINE : null
  },
}))
mock.module('~/claim/useClaimAccount', () => ({ useClaimAccount: () => ({ again: () => {}, ...account }) }))
mock.module('~/claim/claimCost', () => ({ useClaimCost: (_: unknown, what: string) => `About $0.01 to ${what}.` }))
/** One object for every test, as the app has, over that test's engine. */
const appRuns = new Proxy({} as typeof runs, {
  get: (_, key) => {
    const value = runs[key as keyof typeof runs] as unknown
    return typeof value === 'function' ? value.bind(runs) : value
  },
})
mock.module('~/services/runs/appRuns', () => ({ runs: appRuns }))
mock.module('~/helpers/hostListings', () => ({
  hostIdentitiesBy: async (attester: string) => {
    expect(attester).toBe(ME)
    await identitiesHeld
    if (identitiesDown) throw new Error('indexer down')
    return owned.map(({ uid: seedUid, name, keptFor }) => ({
      seedUid,
      attester,
      timeCreated: 1,
      data: { displayName: name, ...(keptFor ? { keptFor } : {}) },
    }))
  },
  hostIdentities: async (uids: string[]) => {
    return new Map(
      uids.map((id) => [
        id,
        { seedUid: id, attester: ME, timeCreated: 1, data: { displayName: 'Jane D.' } },
      ]),
    )
  },
}))
mock.module('~/helpers/createIdentity', () => ({
  createIdentity: async ({ displayName }: { displayName: string }) => {
    did.push(`make ${displayName}`)
    return { seedLocalId: 'new-local' }
  },
}))
mock.module('~/helpers/publicHost', () => ({ publicHostOrigin: 'https://host.example.com' }))
mock.module('~/helpers/openExternalUrl', () => ({ openExternalUrl: async (url: string) => void did.push(`open ${url}`) }))
mock.module('~/wallet', () => ({
  signIn: async () => void did.push('sign in'),
  useSigningIn: () => false,
}))
mock.module('~/helpers/features', () => ({
  useFeature: (name: string) => !flagsOff.includes(name),
  featureOn: (name: string) => !flagsOff.includes(name),
  PERMAPRESS_ENV: 'development',
}))
const toast = { text: '', undo: () => {}, close: async () => {} }
mock.module('~/helpers/toast', () => ({
  outcomeToast: () => {},
  failureToast: () => {},
  delayedCommitToast: (t: { text: string; commit: () => Promise<void>; undone: () => void }) => {
    toast.text = t.text
    toast.undo = t.undone
    toast.close = t.commit
  },
}))
// The shell around the page.
mock.module('~/hooks/useShellHost', () => ({ useShellHost: () => {} }))
mock.module('~/components/Shell/AppToaster', () => ({ default: () => null }))
const { Outlet, RouterProvider, createMemoryRouter, createRoutesFromElements, Route } = await import('react-router')
mock.module('~/components/Shell/SeedGateLayout', () => ({ default: () => <Outlet /> }))
mock.module('~/beta/BetaAccessContext', () => ({
  useBetaAccess: () => ({ ...gate, checking: false, error: null, redeem: async () => true }),
}))
const { watchClaimKeys } = await import('~/claim/claimKeys')
const betaAccess = await import('~/helpers/betaAccess')
mock.module('~/helpers/betaAccess', () => ({
  ...betaAccess,
  isBetaGateEnabled: () => gate.gateEnabled,
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { shellRoutes } = await import('~/components/Shell/shellRoutes')

let root: ReturnType<typeof createRoot>
async function draw(path = `/claim/${ASK}`) {
  const app = <Route path="/*" element={<p>The app</p>} />
  const router = createMemoryRouter(createRoutesFromElements(shellRoutes(app)), { initialEntries: [path] })
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<RouterProvider router={router} />))
  await settle()
}
/** Lets reads and the run's steps finish. */
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 25))))
const text = () => document.body.textContent!.replace(/\s+/g, ' ')
const heading = () => document.querySelector('h1')?.textContent
const buttons = () => [...document.querySelectorAll('main button, main a')].map((b) => b.textContent!.trim())
const button = (label: string) => {
  const found = [...document.querySelectorAll('main button, main a')].find((b) => b.textContent!.trim() === label)
  if (!found) throw new Error(`no ${label} in ${buttons().join(', ')}`)
  return found as HTMLButtonElement
}
async function press(label: string) {
  await act(async () => button(label).click())
  await settle()
}
const radios = () => [...document.querySelectorAll<HTMLInputElement>('input[type=radio]')]
async function pick(label: string) {
  const radio = radios().find((r) => r.closest('label')?.textContent?.includes(label))
  if (!radio) throw new Error(`no choice ${label}`)
  await act(async () => radio.click())
}
async function type(value: string) {
  const field = document.querySelector<HTMLInputElement>('input[type=text]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(field, value)
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}

const signedIn = { status: 'ready', address: ME }
const signedOut = { status: 'signedOut' }
const jane = { uid: JANE, name: 'Jane D.' }

beforeEach(() => {
  link = OPEN
  account = signedIn
  owned = [jane]
  flagsOff = []
  kept = true
  postReads = 0
  gate = { gateEnabled: false, unlocked: true }
  identitiesDown = false
  identitiesHeld = null
  did.length = 0
  toast.text = ''
  let attested: string | null = null
  runDeps = {
    publishState: async () => ({ process: 'none' }),
    publishRecord: async (record) => {
      did.push(`publish ${record.name}`)
      return { seedUid: NEW }
    },
    retryPublish: () => {},
    restoreGaveUp: () => false,
    sleep: async () => {},
    myAddress: async () => ME,
    readLink: async () => link as ClaimLinkState,
    liveClaimer: async () => attested,
    keyFor: () => KEY as never,
    forgetKey: () => {},
    attest: async ({ identityUid }) => {
      did.push(`claim ${identityUid}`)
      attested = identityUid
      link = { ...(claimed() as Extract<ClaimLinkState, { kind: 'claimed' }>), identityUid }
    },
  }
  runs = createRuns({
    store: memoryStore(),
    // Read at each call, so a test can change a step after the run began.
    definitions: [createStandInClaimRun(new Proxy({} as ClaimRunDeps, { get: (_, key) => runDeps[key as keyof ClaimRunDeps] }))],
    resources: { seed: () => true, wallet: () => ({ address: ME }) },
    bus: null,
    locks: createLockTable().locksFor('tab'),
  })
})
afterEach(async () => {
  await act(async () => root.unmount())
  runs.close()
  document.body.innerHTML = ''
})

describe('before answering', () => {
  test('signed out: who asks, what for, and Connect', async () => {
    account = signedOut
    await draw()
    expect(heading()).toBe('Saltline Press asks you to claim a byline')
    expect(text()).toContain('Jane Doe')
    expect(text()).toContain('PermaPress')
    expect(text()).toContain('Low tide at the old cannery')
    expect(text()).toContain('3 Oct 2026')
    expect(text()).toContain('What claiming does')
    expect(text()).toContain('you can’t edit or unpublish them')
    expect(text()).toContain(
      'It covers every post above. If you didn’t write all of them, talk to Saltline Press before you agree.',
    )
    expect(buttons()).not.toContain('Agree')
    await press('Connect')
    expect(did).toEqual(['sign in'])
  })

  test('identities that couldn’t be read are not called missing, and no new one is offered', async () => {
    identitiesDown = true
    await draw()
    expect(text()).toContain('Couldn’t read your identities.')
    expect(text()).not.toContain('You don’t have one yet')
    expect(text()).not.toContain('Make my identity')
    expect(button('Agree').disabled).toBe(true)
    identitiesDown = false
    await press('Try again')
    await settle()
    expect(radios()).toHaveLength(2)
    expect(button('Agree').disabled).toBe(false)
  })

  test('signed in: their identities, a new one, the cost and the answer', async () => {
    await draw()
    expect(heading()).toBe('Claim Jane Doe')
    expect(radios()).toHaveLength(2)
    expect(text()).toContain('Low tide at the old cannery')
    expect(text()).toContain('About $0.01 to record the claim.')
    expect(buttons()).toContain('Agree')
    await pick('Make my identity')
    expect(text()).toContain('About $0.01 to publish your identity and record the claim.')
    await type('   ')
    expect(button('Agree').disabled).toBe(true)
  })

  test("a stand-in can't be chosen", async () => {
    owned = [
      jane,
      { uid: KEPT, name: 'Pat Imani', keptFor: uid('2') },
    ]
    await draw()
    expect(radios()).toHaveLength(2)
    expect(text()).not.toContain('Pat Imani')
  })

  test('with no identity, making one is the only choice', async () => {
    owned = []
    await draw()
    expect(radios()).toHaveLength(0)
    expect(text()).toContain('You don’t have one yet.')
    expect(document.querySelector<HTMLInputElement>('input[type=text]')?.value).toBe('Jane Doe')
  })

  test('it doesn’t say they have none until the network has answered', async () => {
    let answered = () => {}
    identitiesHeld = new Promise((done) => (answered = done))
    await draw()
    expect(text()).not.toContain('You don’t have one yet.')
    expect(text()).not.toContain('Make my identity')
    expect(text()).toContain('Looking for your identities…')
    expect(button('Agree').disabled).toBe(true)
    answered()
    await settle()
    expect(radios()).toHaveLength(2)
    expect(text()).toContain('Jane D.')
  })

  test('Not now records nothing, and the ask is still there', async () => {
    await draw()
    await press('Not now')
    expect(text()).toContain('Nothing was recorded.')
    expect(text()).toContain('The link still works if you change your mind.')
    await press('Back to the ask')
    expect(heading()).toBe('Claim Jane Doe')
    expect(did).toEqual([])
  })
})

describe('answering', () => {
  test('a new identity is published, then claims', async () => {
    owned = []
    await draw()
    await type('Jane D.')
    await press('Agree')
    expect(did).toEqual(['make Jane D.', 'publish Jane D.', `claim ${NEW}`])
    expect(heading()).toBe('You claimed this byline')
  })

  test('running: the step it is on, and that the tab stays open', async () => {
    let publish = () => {}
    runDeps.publishRecord = () => new Promise((done) => (publish = () => done({ seedUid: NEW })))
    owned = []
    await draw()
    await press('Agree')
    expect(heading()).toBe('Claiming Jane Doe')
    expect(document.querySelector('[aria-current=step]')?.textContent).toContain('Publishing Jane Doe')
    expect(text()).toContain('Recording the claim')
    expect(text()).toContain(
      'Keep this tab open until it finishes. If it closes, open the link again and it carries on.',
    )
    publish()
    await settle()
  })

  test('failed: what is published, that the byline hasn’t changed, and Try again', async () => {
    const { attest } = runDeps
    runDeps.attest = async () => {
      throw new Error('The network said no.')
    }
    owned = []
    await draw()
    await press('Agree')
    expect(heading()).toBe('Couldn’t record the claim.')
    expect(text()).toContain('Your identity Jane Doe is published and won’t be published again. The byline hasn’t changed.')
    expect(text()).toContain('The network said no.')
    runDeps.attest = attest
    await press('Try again')
    expect(did).toEqual(['make Jane Doe', 'publish Jane Doe', `claim ${NEW}`])
    expect(heading()).toBe('You claimed this byline')
  })

  test('a claim that lands after its send failed shows by itself', async () => {
    runDeps.attest = async () => {
      throw new Error('The network said no.')
    }
    await draw()
    await press('Agree')
    expect(heading()).toBe('Couldn’t record the claim.')
    link = claimed()
    await act(async () => void (await new Promise((done) => setTimeout(done, 2200))))
    expect(heading()).toBe('You claimed this byline')
  })

  test('looking for it reads the link, not the posts again', async () => {
    runDeps.attest = async () => {
      throw new Error('The network said no.')
    }
    await draw()
    await press('Agree')
    const before = postReads
    await act(async () => void (await new Promise((done) => setTimeout(done, 2200))))
    expect(postReads).toBe(before)
    expect(heading()).toBe('Couldn’t record the claim.')
  })

  test('failed before the identity was published says so, not that it was', async () => {
    runDeps.publishRecord = async () => {
      throw new Error('Jane Doe did not publish.')
    }
    owned = []
    await draw()
    await press('Agree')
    expect(heading()).toBe('Couldn’t publish Jane Doe.')
    expect(text()).not.toContain('is published')
    expect(text()).toContain('The byline hasn’t changed.')
    expect(buttons()).toContain('Try again')
  })

  test('a claim that hasn’t shown yet isn’t called unrecorded', async () => {
    runDeps.attest = async () => {}
    await draw()
    await press('Agree')
    expect(heading()).toBe('The claim hasn’t shown up yet.')
    expect(text()).not.toContain('The byline hasn’t changed.')
    expect(buttons()).toContain('Try again')
  })

  test('someone else got there first', async () => {
    runDeps.publishRecord = async () => {
      link = { kind: 'used', standInUid: STAND_IN }
      return { seedUid: NEW }
    }
    owned = []
    await draw()
    await press('Agree')
    expect(heading()).toBe('Someone else used this link first.')
    expect(text()).toContain('Your identity Jane Doe is published and is yours.')
    expect(text()).toContain('Tell Saltline Press')
  })

  test('cancelled while the identity published: the identity is still theirs', async () => {
    runDeps.publishRecord = async () => {
      link = { kind: 'cancelled', standInUid: STAND_IN }
      return { seedUid: NEW }
    }
    owned = []
    await draw()
    await press('Agree')
    expect(heading()).toBe('Saltline Press cancelled this ask.')
    expect(text()).toContain('Your identity Jane Doe is published and is yours.')
  })

  test('Agree is sent once', async () => {
    await draw()
    await act(async () => {
      button('Agree').click()
      button('Agree').click()
    })
    await settle()
    expect(await runs.list({ kind: STAND_IN_CLAIM_KIND })).toHaveLength(1)
    expect(did).toEqual([`claim ${JANE}`])
  })

  test('opened again, the page shows the run where it is', async () => {
    runDeps.liveClaimer = () => new Promise(() => {})
    const input: ClaimRunInput = {
      askUid: ASK,
      standInUid: STAND_IN,
      standInName: 'Jane Doe',
      publicationName: 'Saltline Press',
      identity: { name: 'Jane D.', seedUid: JANE },
    }
    await runs.start(STAND_IN_CLAIM_KIND, input, { subjects: [ASK] })
    await draw()
    expect(heading()).toBe('Claiming Jane Doe')
    expect(document.querySelector('[aria-current=step]')?.textContent).toContain('Checking that the byline is yours')
  })
})

describe('after', () => {
  test('claimed by them: what changed, their page, and giving it back', async () => {
    link = claimed()
    await draw()
    expect(heading()).toBe('You claimed this byline')
    expect(text()).toContain(
      'Saltline Press’s posts by Jane Doe now name your identity, Jane D., and its next ones will too. A page someone opened before may show the old byline once more; reload it.',
    )
    expect(text()).toContain('Keep the link. It’s where you can give the byline back.')
    expect(text()).not.toContain('Open PermaPress')
    await press('View my page')
    expect(did[0]).toStartWith('open https://host.example.com/identities/jane-d')
  })

  test('Give back the byline waits out Undo, then the page says so', async () => {
    link = claimed()
    await draw()
    await press('Give back the byline')
    expect(toast.text).toBe(
      'Byline given back. Saltline Press’s posts by Jane Doe say “byline kept by Saltline Press” again.',
    )
    expect(did).toEqual([])
    expect(buttons()).not.toContain('Give back the byline')
    await act(async () => toast.undo())
    expect(buttons()).toContain('Give back the byline')
    await press('Give back the byline')
    await act(async () => toast.close())
    await settle()
    expect(did).toEqual([`give back ${uid('c')}`])
    expect(heading()).toBe('You gave this byline back.')
    expect(text()).toContain('Your identity is still yours. To claim the byline again, ask Saltline Press for a new link.')
  })

  test('the publication was unpublished: still theirs to give back', async () => {
    link = claimed()
    kept = false
    await draw()
    expect(heading()).toBe('You claimed this byline')
    expect(text()).toContain('The publication that kept it isn’t published any more, so its posts don’t show your identity.')
    expect(text()).not.toContain('Another wallet')
    await press('Give back the byline')
    expect(toast.text).toBe('Byline given back.')
    await act(async () => toast.close())
    await settle()
    expect(did).toEqual([`give back ${uid('c')}`])
    expect(heading()).toBe('You gave this byline back.')
  })

  test('their claim no longer shows: said so, and still theirs to give back', async () => {
    link = { kind: 'used', standInUid: STAND_IN, claimUid: uid('c'), attester: ME }
    await draw()
    expect(heading()).toBe('You claimed this byline')
    expect(text()).toContain(
      'Saltline Press’s posts by Jane Doe don’t show your identity. It isn’t published any more, or someone has claimed the byline since.',
    )
    expect(text()).not.toContain('Another wallet')
    await press('Give back the byline')
    expect(toast.text).toBe('Byline given back.')
    await act(async () => toast.close())
    expect(did).toEqual([`give back ${uid('c')}`])
  })

  test('someone else’s claim that no longer shows is not theirs to give back', async () => {
    link = { kind: 'used', standInUid: STAND_IN, claimUid: uid('c'), attester: STRANGER }
    await draw()
    expect(heading()).toBe('This link was already used.')
    expect(buttons()).not.toContain('Give back the byline')
  })

  test('ended by the owner', async () => {
    link = { kind: 'ended', standInUid: STAND_IN, attester: ME }
    await draw()
    expect(heading()).toBe('Saltline Press ended this claim.')
    expect(text()).toContain('Your identity is still yours.')
    expect(text()).toContain('ask Saltline Press for a new link')
  })

  test('ended and given back are shown only to the claimer', async () => {
    for (const kind of ['ended', 'givenBack'] as const) {
      link = { kind, standInUid: STAND_IN, attester: STRANGER }
      await draw()
      expect(heading()).toBe(kind === 'ended' ? 'Saltline Press cancelled this ask.' : 'This link was already used.')
      await act(async () => root.unmount())
      document.body.innerHTML = ''
      account = signedOut
      await draw()
      expect(heading()).toBe('This link was already used.')
      expect(buttons()).toContain('Connect')
      await act(async () => root.unmount())
      document.body.innerHTML = ''
      account = signedIn
    }
    await draw()
  })

  test('the claimer signed out can connect from the used page', async () => {
    link = claimed()
    account = signedOut
    await draw()
    expect(heading()).toBe('This link was already used.')
    await press('Connect')
    expect(did).toEqual(['sign in'])
    await act(async () => root.unmount())
    document.body.innerHTML = ''
    account = signedIn
    await draw()
    expect(heading()).toBe('You claimed this byline')
  })

  test('used by another account', async () => {
    link = claimed(STRANGER)
    await draw()
    expect(heading()).toBe('This link was already used.')
    expect(buttons()).not.toContain('Connect')
    expect(buttons()).not.toContain('Give back the byline')
  })

  test('cancelled, missing its key, and no ask', async () => {
    const cases: [ClaimLinkState, string, string][] = [
      [{ kind: 'cancelled', standInUid: STAND_IN }, 'Saltline Press cancelled this ask.', 'ask Saltline Press for a new link'],
      [{ kind: 'noKey', standInUid: STAND_IN }, 'This link is missing its last part.', 'Ask for it again'],
      [{ kind: 'notFound' }, 'There’s no ask here.', 'Check the link'],
    ]
    for (const [state, title, says] of cases) {
      link = state
      await draw()
      expect(heading()).toBe(title)
      expect(text()).toContain(says)
      expect(buttons()).not.toContain('Agree')
      await act(async () => root.unmount())
      document.body.innerHTML = ''
    }
    expect(MISSING_KEY).toStartWith('This link is missing its last part.')
    await draw('/claim/nonsense')
    expect(heading()).toBe('There’s no ask here.')
  })

  test('the full link pasted over the cut-off one opens the ask, with no reload', async () => {
    window.history.replaceState(null, '', `/claim/${ASK}`)
    watchClaimKeys()
    link = { kind: 'noKey', standInUid: STAND_IN }
    await draw()
    expect(heading()).toBe('This link is missing its last part.')
    link = OPEN
    await act(async () => {
      window.location.hash = `0x${'17'.repeat(32)}`
      await new Promise((done) => setTimeout(done, 50))
    })
    expect(window.location.hash).toBe('')
    expect(heading()).toBe('Claim Jane Doe')
  })

  test("EAS didn't answer", async () => {
    link = new Error('indexer down')
    await draw()
    expect(heading()).toBe('Couldn’t read this ask.')
    link = OPEN
    await press('Try again')
    expect(heading()).toBe('Claim Jane Doe')
  })
})

describe('the route', () => {
  test('the claim route shows without an invite', async () => {
    gate = { gateEnabled: true, unlocked: false }
    await draw()
    expect(heading()).toBe('Claim Jane Doe')
  })

  test('every other route still needs one', async () => {
    gate = { gateEnabled: true, unlocked: false }
    await draw('/posts')
    expect(text()).toContain('Invite code')
    expect(text()).not.toContain('The app')
  })

  test('with either flag off the route is Not found', async () => {
    for (const flag of ['stand-in-claims', 'stand-ins']) {
      flagsOff = [flag]
      await draw()
      expect(heading()).toBe('Page not found')
      expect(text()).not.toContain('Jane Doe')
      await act(async () => root.unmount())
      document.body.innerHTML = ''
    }
    await draw()
  })

  test('the page has no way into the app', async () => {
    await draw()
    expect(document.querySelector('nav')).toBeNull()
    expect([...document.querySelectorAll('header a')]).toHaveLength(0)
  })
})
