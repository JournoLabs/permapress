// What this device knows of a seed's Unpublish: a failed read, or a seed it hasn't synced, proves nothing.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })

type Row = { revokedAt: number | null; seedAttestationUid: string | null }
let rows: Record<string, Row | Error>
let wait: Promise<void> | null
mock.module('@seedprotocol/sdk', () => ({
  getSeedPublishState: async ({ seedUid }: { seedUid: string }) => {
    if (wait) await wait
    const row = rows[seedUid] ?? { revokedAt: null, seedAttestationUid: null }
    if (row instanceof Error) throw row
    return row
  },
}))
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { useRevokedSeeds, useSeedRevocations } = await import('./useRevokedSeeds')

let seen: ReturnType<typeof useSeedRevocations>
let revoked: ReturnType<typeof useRevokedSeeds>
const Harness = ({ uids, revision }: { uids: string[]; revision?: unknown }) => {
  seen = useSeedRevocations(uids, revision)
  revoked = useRevokedSeeds(uids)
  return null
}
let root: ReturnType<typeof createRoot>
const draw = (uids: string[], revision?: unknown) => act(async () => root.render(<Harness uids={uids} revision={revision} />))
beforeEach(() => {
  wait = null
  rows = {
    live: { revokedAt: null, seedAttestationUid: 'live' },
    gone: { revokedAt: 5, seedAttestationUid: 'gone' },
    broken: new Error('locked'),
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => act(() => root.unmount()))

test('only a seed this device has, and could read, is known', async () => {
  await draw(['live', 'gone', 'broken', 'unsynced'])
  expect(seen.answered).toBe(true)
  expect([...seen.known]).toEqual([['live', null], ['gone', 5]])
  expect([...revoked]).toEqual([['gone', 5]])
})

test('it says when it hasn’t answered yet, for new seeds too', async () => {
  let release = () => {}
  wait = new Promise((resolve) => (release = resolve))
  await draw(['live'])
  expect(seen.answered).toBe(false)
  await act(async () => release())
  expect(seen.answered).toBe(true)
  wait = new Promise((resolve) => (release = resolve))
  await draw(['live', 'gone'])
  expect(seen.answered).toBe(false)
  await act(async () => release())
  expect(seen.known.get('gone')).toBe(5)
})

test('a new revision reads again, keeping the last answer meanwhile', async () => {
  await draw(['unsynced'], 1)
  expect(seen.known.has('unsynced')).toBe(false)
  rows.unsynced = { revokedAt: null, seedAttestationUid: 'unsynced' }
  await draw(['unsynced'], 2)
  expect(seen.known.get('unsynced')).toBeNull()
  expect(seen.answered).toBe(true)
})
