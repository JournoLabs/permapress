// PP-0190 (0340): a Gallery section that gains an item with no image switches to List and says so,
// by whichever route the item arrived. An item that hasn't loaded, or that Add work is still
// reading, switches nothing.
import { beforeEach, expect, mock, test } from 'bun:test'

type Row = { value: unknown; save?: () => Promise<void> }
type MockItem = { modelName: string; seedLocalId: string; seedUid?: string; allProperties: Record<string, Row> }

let items: MockItem[] = []
const live = new Set<string>()
const said: string[] = []
let undoLast: (() => Promise<void>) | undefined

function make(modelName: string, seedLocalId: string, values: Record<string, unknown> = {}): MockItem {
  const item = {
    modelName,
    seedLocalId,
    allProperties: Object.fromEntries(
      Object.entries(values).map(([name, value]) => [name, { value, save: async () => {} }]),
    ),
  }
  items.push(item)
  return item
}

const find = (id?: string) => items.find((i) => i.seedLocalId === id || (!!i.seedUid && i.seedUid === id))

mock.module('@seedprotocol/sdk', () => ({
  createNewItem: async ({ modelName, ...values }: { modelName: string }) => {
    const { seedLocalId } = make(modelName, `new-${items.length}`, values)
    return { seedLocalId }
  },
  Item: {
    find: async ({ seedLocalId, seedUid }: { seedLocalId?: string; seedUid?: string }) => find(seedLocalId ?? seedUid),
    all: async () => [],
  },
  ItemProperty: { create: () => undefined },
  getCorrectId: (id: string) => ({ localId: id }),
  getPublishPendingDiff: async () => ({ pendingProperties: [], lastPublishedVersionUid: null }),
  metadata: {},
  BaseDb: {
    getAppDb: () => ({
      select: () => ({
        from: () => ({
          where: async (names: string[]) =>
            items.flatMap((i) =>
              Object.entries(i.allProperties)
                .filter(([name]) => names.includes(name))
                .map(([, row]) => ({ value: row.value, seedLocalId: i.seedLocalId, seedUid: i.seedUid ?? null })),
            ),
        }),
      }),
    }),
  },
}))
mock.module('drizzle-orm', () => ({
  and: () => undefined,
  eq: () => undefined,
  or: () => undefined,
  inArray: (_column: unknown, names: string[]) => names,
}))
mock.module('~/helpers/toast', () => ({
  attempt: async (_l: string, failure: string, act: () => Promise<unknown>) => {
    try {
      return await act()
    } catch {
      said.push(failure)
      return undefined
    }
  },
  failureToast: (text: string) => said.push(text),
  outcomeToast: (text: string) => said.push(text),
  noticeToast: (text: string) => said.push(text),
  undoAfterToast: ({ text, undo }: { text: string; undo: () => Promise<void> }) => {
    said.push(text)
    undoLast = undo
  },
}))
mock.module('~/services/addPortfolioWork/addPortfolioWorkRuns', () => ({
  addWorkRunning: async (clipId: string) => live.has(clipId),
}))

const { addPostToSection, moveToSection, removeFromPortfolio, removePortfolioSection } = await import('./createPortfolio')
const { clipImageRemoved, clipSettled } = await import('./portfolioGallery')

const view = (section: MockItem) => section.allProperties.layout?.value
const NOW_LIST = 'Photos now shows as List. Gallery needs an image on every item.'

let bare: MockItem
let photos: MockItem
let work: MockItem
let portfolio: MockItem

beforeEach(() => {
  items = []
  live.clear()
  said.length = 0
  undoLast = undefined
  make('PortfolioClip', 'pictured', { image: 'a.png' })
  bare = make('PortfolioClip', 'bare', { title: 'No picture' })
  photos = make('PortfolioSection', 'photos', { name: 'Photos', layout: 'gallery', clips: ['pictured'] })
  work = make('PortfolioSection', 'work', { name: 'Work', layout: 'list', clips: ['bare'] })
  portfolio = make('Portfolio', 'p', { sections: ['photos', 'work'], featured: [] })
})

test('moving an item with no image into a Gallery section shows it as List', async () => {
  expect(await moveToSection(work, photos, bare, 'Photos')).toBe(true)
  expect(view(photos)).toBe('list')
  expect(said).toEqual(['Moved to Photos, which now shows as List. Gallery needs an image on every item.'])
})

test('moving an item with an image leaves the Gallery alone', async () => {
  const other = make('PortfolioClip', 'other', { image: 'b.png' })
  work.allProperties.clips!.value = ['other']
  await moveToSection(work, photos, other, 'Photos')
  expect(view(photos)).toBe('gallery')
  expect(said).toEqual(['Moved to Photos.'])
})

test('an item that can’t be loaded switches nothing', async () => {
  items = items.filter((i) => i !== bare)
  await moveToSection(work, photos, bare, 'Photos')
  expect(view(photos)).toBe('gallery')
})

test('an item Add work is still reading waits until its read ends', async () => {
  live.add('bare')
  await moveToSection(work, photos, bare, 'Photos')
  expect(view(photos)).toBe('gallery')

  live.clear()
  await clipSettled('bare')
  expect(view(photos)).toBe('list')
  expect(said).toEqual(['Moved to Photos.', NOW_LIST])
})

test('a read that ends with an image, or in a List section, says nothing', async () => {
  await clipSettled('pictured')
  await clipSettled('bare')
  expect(view(photos)).toBe('gallery')
  expect(said).toEqual([])
})

test('a read that ends in a section no portfolio lists says nothing', async () => {
  photos.allProperties.clips!.value = ['bare']
  portfolio.allProperties.sections!.value = ['work']
  await clipSettled('bare')
  expect(view(photos)).toBe('gallery')
  expect(said).toEqual([])
})

test('removing an item’s image shows its Gallery section as List', async () => {
  await clipImageRemoved(photos)
  expect(view(photos)).toBe('list')
  expect(said).toEqual([NOW_LIST])
})

test('removing an image in Grid changes nothing', async () => {
  photos.allProperties.layout!.value = 'grid'
  await clipImageRemoved(photos)
  expect(view(photos)).toBe('grid')
  expect(said).toEqual([])
})

test('adding one of your posts, which has no image, shows the section as List', async () => {
  await addPostToSection(photos, { seedUid: '0x1', versionUid: '0x2', datePublished: '' })
  expect(view(photos)).toBe('list')
  expect(said).toEqual([NOW_LIST])
})

test('removing a section moves its items into a Gallery neighbour, and Undo restores the Gallery', async () => {
  await removePortfolioSection(portfolio, [photos, work], work, { section: 'Work', neighbour: () => 'Photos' })
  expect(view(photos)).toBe('list')
  expect(said).toEqual([
    'Removed Work. Its item moved to Photos, which now shows as List. Gallery needs an image on every item.',
  ])
  await undoLast!()
  expect(view(photos)).toBe('gallery')
  expect(photos.allProperties.clips!.value).toEqual(['pictured'])
})

test('Undo of a section removal keeps a view chosen since', async () => {
  await removePortfolioSection(portfolio, [photos, work], work, { section: 'Work', neighbour: () => 'Photos' })
  photos.allProperties.layout!.value = 'grid'
  await undoLast!()
  expect(view(photos)).toBe('grid')
})

test('Undo of a removal puts an item back into a section made a Gallery meanwhile, as List', async () => {
  work.allProperties.clips!.value = ['pictured', 'bare']
  await removeFromPortfolio(portfolio, [work], bare)
  work.allProperties.layout!.value = 'gallery'
  await undoLast!()
  expect(work.allProperties.clips!.value).toEqual(['pictured', 'bare'])
  expect(view(work)).toBe('list')
  expect(said).toEqual(['Removed from portfolio.', 'Work now shows as List. Gallery needs an image on every item.'])
})

test('a switch that fails says so, and the move stands', async () => {
  photos.allProperties.layout!.save = async () => {
    throw new Error('refused')
  }
  expect(await moveToSection(work, photos, bare, 'Photos')).toBe(true)
  expect(said).toEqual(['Couldn’t show Photos as List. It is still a Gallery, with an item that has no image.'])
})
