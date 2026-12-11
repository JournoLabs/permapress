// G08-08: a post's live address uses its title's slug and name as the title's last published
// version holds them. An unpublished slug edit on the title moved the post's printed address and
// link before the host knew it.
import { expect, mock, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const POST = '0x' + '1'.repeat(64)
const TITLE = '0x' + '2'.repeat(64)

type Values = Record<string, Record<string, string>>
let values: Values = {}
let titlePending: { propertyName: string; pending: boolean; previousPublishedValue: string | null }[] = []

mock.module('@seedprotocol/react', () => ({
  useItemProperty: ({ propertyName, seedUid }: { propertyName: string; seedUid?: string }) => {
    const value = seedUid ? values[seedUid]?.[propertyName] : undefined
    return { property: value === undefined ? undefined : { value } }
  },
  useItem: ({ seedUid }: { seedUid?: string }) => ({
    item: seedUid === TITLE ? { seedUid: TITLE, seedLocalId: 'title-loc1' } : undefined,
  }),
}))
mock.module('@seedprotocol/sdk', () => ({
  isValidEasAttestationUid: (v: string) => /^0x[0-9a-f]{64}$/i.test(v) && !/^0x0{64}$/i.test(v),
}))
mock.module('~/helpers/publicHost', () => ({ publicHostOrigin: 'https://permapress.xyz' }))
mock.module('~/hooks/usePublishPendingDiff', () => ({
  usePublishPendingDiff: ({ seedUid }: { seedUid?: string }) => ({
    pendingDiff: {
      pendingProperties: seedUid === TITLE ? titlePending : [],
      lastPublishedVersionUid: null,
      lastVersionPublishedAt: null,
    },
  }),
}))

const { usePostLivePage } = await import('./usePostLivePage')

const livePage = () => {
  let out: unknown = null
  const Probe = () => {
    out = usePostLivePage({
      seedLocalId: 'post-loc01',
      seedUid: POST,
      pendingDiff: { pendingProperties: [], lastPublishedVersionUid: null, lastVersionPublishedAt: null },
      seedPublishState: { revokedAt: null } as never,
    })
    return null
  }
  renderToStaticMarkup(createElement(Probe))
  return out as { url: string | null; address: string } | null
}

test('a pending slug edit on the title does not move the post link', () => {
  values = {
    [POST]: { slug: 'tender', title: 'Tender', publication: TITLE },
    [TITLE]: { slug: 'new-ledger', name: 'The Ledger' },
  }
  titlePending = [{ propertyName: 'slug', pending: true, previousPublishedValue: 'the-ledger' }]
  expect(livePage()?.url).toBe('https://permapress.xyz/the-ledger-22222222/tender-11111111')

  titlePending = []
  expect(livePage()?.address).toBe('permapress.xyz/new-ledger-22222222/tender-11111111')
})
