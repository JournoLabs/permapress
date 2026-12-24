// A refused delete (409) says the server's reason, whichever it is (0341).
import { beforeEach, expect, mock, test } from 'bun:test'

type Options = { onAutoClose?: () => void }
const shown: string[] = []
let last: Options = {}
const sonner = Object.assign(
  (text: string, options?: Options) => {
    shown.push(text)
    last = options ?? {}
    return shown.length
  },
  { dismiss: () => {} },
)
mock.module('sonner', () => ({ toast: sonner }))

process.env.VITE_BILLING_ENABLED = '1'
const { startDeletePipeline } = await import('./autoPublishDelete')

const realFetch = globalThis.fetch
beforeEach(() => {
  shown.length = 0
})

/** Deletes, lets the Undo window run out, and returns the toast that follows. */
async function deleteAnswered(status: number, body: string): Promise<string | undefined> {
  const warn = console.warn
  console.warn = () => {}
  globalThis.fetch = (async () => new Response(body, { status })) as unknown as typeof fetch
  try {
    startDeletePipeline({
      ensureSession: async () => 'token',
      walletLower: '0xada',
      pipeline: { id: 9, enabled: false },
      title: 'Field Notes',
    })
    last.onAutoClose?.()
    await new Promise((r) => setTimeout(r, 5))
  } finally {
    globalThis.fetch = realFetch
    console.warn = warn
  }
  return shown[1]
}

test('a Re-publish in the way is named, and no post is said to be publishing', async () => {
  expect(await deleteAnswered(409, JSON.stringify({ error: 'A Re-publish is using this feed. Cancel it first.' }))).toBe(
    'Couldn’t delete Field Notes: a Re-publish is using this feed. Cancel it first. Nothing changed.',
  )
})

test('a post publishing is said when one is', async () => {
  expect(
    await deleteAnswered(409, JSON.stringify({ error: 'A post is publishing. Try again when it finishes.' })),
  ).toBe('Couldn’t delete Field Notes: a post is publishing. Try again when it finishes. Nothing changed.')
})

test('a 409 that gives no reason claims none', async () => {
  expect(await deleteAnswered(409, '<html>')).toBe('Couldn’t delete Field Notes: Delete failed (409). Nothing changed.')
})
