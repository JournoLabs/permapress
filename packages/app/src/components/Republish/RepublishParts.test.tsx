// The Re-publish tab's parts as drawn: Needs you and All posts (0330), and Which posts (0327).
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedItemRunResponse } from '~/helpers/autoPublishApi'
import type { Candidate, Migration } from '~/helpers/republishApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const UP = `0x${'ab'.repeat(32)}`
const GONE = `0x${'cd'.repeat(32)}`
mock.module('~/hooks/useRevokedSeeds', () => ({ useRevokedSeeds: () => new Map([[GONE, 1_797_000_000]]) }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { candidate, migration } = await import('~/helpers/republishTestData')
const { default: ProgressView } = await import('./ProgressView')
const { default: WhichPostsStep } = await import('./WhichPostsStep')
const { default: TestStep } = await import('./TestStep')
const { needsYouRuns } = await import('~/helpers/republishView')
const { useRepublishSelection } = await import('~/hooks/useRepublishSelection')

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLElement
async function draw(node: React.ReactNode) {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(node))
}
const buttons = () => [...host.querySelectorAll('button')].map((b) => b.textContent)
const needsYou = () => host.querySelector('section')!
const press = (name: string, at = 0) =>
  act(async () => [...host.querySelectorAll('button')].filter((b) => b.textContent === name)[at]!.click())
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
})

const run = (id: number, over: Partial<FeedItemRunResponse>): FeedItemRunResponse => ({
  id,
  itemKey: `k${id}`,
  itemTitle: `Post ${id}`,
  status: 'failed',
  error: null,
  seedUid: null,
  createdAt: '2026-12-10T14:00:00Z',
  migrationId: 3,
  ...over,
})
const post = (id: number, over: Partial<FeedItemRunResponse>) => candidate(id, { approvalId: 1, run: run(id, over) })

const retried: number[][] = []
const progressView = (m: Partial<Migration>, candidates: Candidate[], assigned: string[] = []) =>
  draw(
    <ProgressView
      m={migration({ approvedCount: 5, ...m })}
      candidates={candidates}
      publicationName="Field Notes"
      publicationUrl={null}
      waiting={needsYouRuns(candidates)}
      isAuthorAssigned={(name) => assigned.includes(name)}
      holding
      busy={false}
      retryingRunId={null}
      onRetry={(ids) => retried.push(ids)}
      onDecide={() => undefined}
      pause={async () => undefined}
      resume={async () => undefined}
      cancelling={false}
      onCancel={() => undefined}
      onSettings={() => undefined}
      pipelineEnabled={false}
    />,
  )
const stuck = [
  post(1, { error: 'Gone.' }),
  post(2, { error: 'Gone.' }),
  post(3, { status: 'held', heldAuthor: 'M. Ruiz', error: 'Waiting on a name.' }),
]

test('a post support has to check has no Try again, and retrying together leaves it out', async () => {
  retried.length = 0
  await progressView({ status: 'running' }, [...stuck.slice(0, 2), post(4, { error: 'No match.', needsCheck: true })])
  expect(needsYou().textContent).toContain('Support needs to check this before it can be tried again.')
  expect(needsYou().textContent).toContain('2 didn’t publish')
  await press('Try again')
  expect(retried).toEqual([[1, 2]])
})

test('while it runs, failed posts retry together and a held name is decided, with Auto-publish off', async () => {
  retried.length = 0
  await progressView({ status: 'running' }, stuck)
  expect(buttons().filter((b) => b === 'Try again')).toHaveLength(3)
  expect(buttons()).toContain('Decide who this is')
  await press('Try again')
  expect(retried).toEqual([[1, 2]])
})

test('once the name is assigned the held post offers Try again', async () => {
  retried.length = 0
  await progressView({ status: 'running' }, [stuck[2]!], ['M. Ruiz'])
  expect(buttons()).not.toContain('Decide who this is')
  expect(needsYou().textContent).toContain('M. Ruiz is assigned now.')
  await press('Try again')
  expect(retried).toEqual([[3]])
})

test('paused and cancelled offer no retry', async () => {
  await progressView({ status: 'paused', pausedReason: 'author' }, stuck)
  expect(buttons()).not.toContain('Try again')
  expect(needsYou().textContent!.match(/Resume to try again\./g)).toHaveLength(3)
  act(() => root?.unmount())
  host.remove()
  await progressView({ status: 'cancelled' }, stuck)
  expect(buttons()).not.toContain('Try again')
  expect(buttons()).not.toContain('Decide who this is')
})

test('an unpublished post loses its seal and its page link', async () => {
  await progressView({ status: 'done' }, [post(1, { status: 'sealed', seedUid: UP }), post(2, { status: 'sealed', seedUid: GONE })])
  const [up, gone] = [...host.querySelectorAll('tbody tr')]
  expect(up!.querySelector('a')).not.toBeNull()
  expect(up!.querySelector('svg')).not.toBeNull()
  expect(gone!.textContent).toContain('Unpublished')
  expect(gone!.querySelector('a, svg')).toBeNull()
})

test('a post published minutes ago says it is live, and links, once the host has the page', async () => {
  const realFetch = globalThis.fetch
  let answer = () => {}
  const asked: string[] = []
  globalThis.fetch = ((url: string) => {
    asked.push(url)
    return new Promise((resolve) => {
      answer = () => resolve(new Response(JSON.stringify({ ready: true, path: '/field-notes-aaaaaaaa/post-1-abababab' })))
    })
  }) as unknown as typeof fetch
  try {
    await progressView({ status: 'running' }, [
      post(1, { status: 'sealed', seedUid: UP, createdAt: '2026-12-10T14:00:00Z', publishingAt: new Date().toISOString() }),
      post(2, { status: 'sealed', seedUid: `0x${'ef'.repeat(32)}` }),
    ])
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))))
    const [recent, older] = [...host.querySelectorAll('tbody tr')]
    expect(recent!.textContent).toContain('Waiting for the page…')
    expect(recent!.textContent).not.toContain('Live on')
    expect(recent!.querySelector('a')).toBeNull()
    // The older post links at once, and nobody asked about it.
    expect(older!.textContent).toContain('Live on Field Notes')
    expect(older!.querySelector('a')).not.toBeNull()
    expect(asked).toHaveLength(1)
    await act(async () => answer())
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 5))))
    expect(recent!.textContent).toContain('Live on Field Notes')
    expect(recent!.querySelector('a')!.getAttribute('href')).toEndWith('/field-notes-aaaaaaaa/post-1-abababab')
  } finally {
    globalThis.fetch = realFetch
  }
})

test('Which posts: a hand edit starts from the preset and says what it would tick', async () => {
  const saved: unknown[] = []
  const candidates = [1, 2, 3].map((id) => candidate(id, { selected: true }))
  const Step = () => {
    const m = migration()
    const selection = useRepublishSelection({
      m,
      candidates,
      save: async (_id, body) => saved.push(body),
      unassignedDefault: { mode: 'hold' },
    })
    return (
      <WhichPostsStep
        m={m}
        candidates={candidates}
        publicationName="Field Notes"
        busy={false}
        selection={selection}
        identities={[]}
        remaining={null}
        home="source"
        titleHome="source"
        onHome={() => undefined}
        sameTitles={new Map()}
        onAssignInSetup={() => undefined}
      />
    )
  }
  await draw(<Step />)
  const boxes = () => [...host.querySelectorAll<HTMLInputElement>('ul input[type=checkbox]')]
  expect(boxes().map((b) => b.checked)).toEqual([true, true, true])
  await act(async () => boxes()[0]!.click())
  await act(async () => boxes()[2]!.click())
  expect(boxes().map((b) => b.checked)).toEqual([false, true, false])
  expect(host.textContent).toContain('Every post found would tick 3.')
  await press('Tick all')
  expect(boxes().map((b) => b.checked)).toEqual([true, true, true])
  act(() => root!.unmount())
  root = null
  expect(saved).toEqual([{ mode: 'manual', picked: [2, 1, 3] }])
})

test('a tested post held on its author says Would hold, not that the test failed', async () => {
  const held = 'Nobody is assigned to Sam Okafor yet.'
  await draw(
    <TestStep
      candidates={[candidate(1), candidate(2), candidate(3)]}
      tests={[
        { run: run(1, { status: 'Tested', error: held, heldAuthor: 'Sam Okafor' }), candidateId: 1, sinceMapChange: true },
        { run: run(2, { status: 'Tested', error: 'Could not extract this URL.' }), candidateId: 2, sinceMapChange: true },
        { run: run(3, { status: 'Tested', error: 'Missing html: this item has no body.' }), candidateId: 3, sinceMapChange: true },
      ]}
      busy={false}
      onTest={async () => undefined}
      onOpenInSetup={() => undefined}
    />,
  )
  const [first, second, third] = [...host.querySelectorAll('li')].filter((li) => li.querySelector('svg'))
  expect(first!.textContent).toContain(`Would hold: ${held}`)
  // The line says the answer; an icon announced as Worked would contradict it.
  expect(host.querySelectorAll('svg[aria-label]').length).toBe(0)
  expect(first!.textContent).not.toContain('Open in Setup')
  expect(second!.textContent).toContain('Would fail: Could not extract this URL.')
  expect(second!.textContent).toContain('Open in Setup')
  // An empty field is a hold too, and Setup is where it's fixed.
  expect(third!.textContent).toContain('Would hold: Missing html')
  expect(third!.textContent).toContain('Open in Setup')
})
