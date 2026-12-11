// G12-09: a post that chose a draft publication stored its local id; once the publication is
// published (listed by uid) the picker still checks it.
import { expect, mock, test } from 'bun:test'

const none = () => null
mock.module('@seedprotocol/react', () => ({
  useItem: none,
  useItems: none,
  useItemProperty: none,
  useCreateItemProperty: none,
}))
mock.module('~/helpers/trash', () => ({ useTrashItems: none, isInTrash: none }))
mock.module('~/helpers/propertySave', () => ({ formatSaveFailureMessage: none, setAndSave: none }))
mock.module('~/contexts/PublishPendingDiffContext', () => ({ usePublishPendingDiffContextOptional: none }))
mock.module('~/components/PublishProcess/UnpublishedChangeDot', () => ({ UnpublishedChangeDot: none }))
mock.module('~/helpers/requestPublishPendingDiffRefresh', () => ({ requestPublishPendingDiffRefresh: none }))
mock.module('~/components/Publication/PublicationLogoThumbnail', () => ({ default: none }))

const { storedPublicationIs } = await import('./SelectPublication')

const published = { seedLocalId: 'L1', seedUid: '0xU1' }

test('a local id stored while the publication was a draft still names it once published', () => {
  expect(storedPublicationIs('L1', published)).toBe(true)
})

test('the uid names it', () => {
  expect(storedPublicationIs('0xU1', published)).toBe(true)
})

test('another id, or nothing stored, does not', () => {
  expect(storedPublicationIs('L2', published)).toBe(false)
  expect(storedPublicationIs('', { seedLocalId: '', seedUid: undefined as unknown as string })).toBe(false)
  expect(storedPublicationIs(null, published)).toBe(false)
})
