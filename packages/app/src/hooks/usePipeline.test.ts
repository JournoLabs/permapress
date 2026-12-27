// Pause changes whether the feed is on, and nothing the author hasn't saved.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedPipelineResponse, FeedPipelineWriteBody } from '~/helpers/autoPublishApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const saved = {
  id: 9,
  feedUrl: 'https://example.com/rss',
  publicationSeedUid: '0xpub',
  publicationName: 'The Paper',
  mappingDocument: { version: 1, sourceKind: 'rss', mappings: [{ sourceId: 'rss-title', propertyName: 'title' }] },
  publishWhen: { join: 'all', conditions: [] },
  enabled: true,
} as unknown as FeedPipelineResponse
const writes: FeedPipelineWriteBody[] = []
const api = await import('~/helpers/autoPublishApi')
mock.module('~/helpers/autoPublishApi', () => ({
  ...api,
  upsertFeedPipeline: async (_t: string, _id: number, body: FeedPipelineWriteBody) => {
    writes.push(body)
    return { ...saved, enabled: body.enabled }
  },
}))
mock.module('~/helpers/enrollAutomation', () => ({ enrollAutomation: async () => ({}) }))
mock.module('~/hooks/useDisconnectAutomation', () => ({ useDisconnectAutomation: () => async () => {} }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { usePipeline } = await import('./usePipeline')

const noop = () => undefined
const withSession = (async (_m: string, fn: (token: string) => Promise<unknown>) => fn('token')) as never
let hook: ReturnType<typeof usePipeline>
const Harness = () => {
  hook = usePipeline({
    supportToken: null,
    supportGrantActive: undefined,
    status: { setError: noop, setStatusNote: noop, withSession },
  })
  return null
}
const root = createRoot(document.body.appendChild(document.createElement('div')))
afterEach(() => act(() => root.unmount()))

test('Pause names no publication, so the server keeps its own name beside its own uid', async () => {
  await act(async () => root.render(React.createElement(Harness)))
  await act(async () => hook.setPipeline(saved))
  await act(async () => hook.handlePausePipeline())
  expect(writes).toHaveLength(1)
  expect(writes[0]).toMatchObject({ feedUrl: saved.feedUrl, mappingDocument: saved.mappingDocument, enabled: false })
  expect(writes[0]!.publicationName).toBeUndefined()
  expect(writes[0]!.publicationSeedUid).toBeUndefined()
  expect(hook.pipeline?.enabled).toBe(false)
})
