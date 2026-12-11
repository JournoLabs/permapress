import { describe, expect, test } from 'bun:test'
import type { IItem, Item } from '@seedprotocol/sdk'
import { postHasEasDisplaySignal, publicationHasEasDisplaySignal } from './useListItemsDisplayReady'

// The hook reads Seed's item actor directly ("Change request: `useItems` should say when a listed item's scalars have loaded"). This pins
// the path it reads, `getService().getSnapshot().context.propertyInstances.get(name).value`, to
// the SDK's types, so a rename fails type-check here before list pages wait out their timeout.
type SnapshotContext = ReturnType<ReturnType<Item<any>['getService']>['getSnapshot']>['context']
type PropertyInstance = NonNullable<
  ReturnType<NonNullable<SnapshotContext['propertyInstances']>['get']>
>
const pinsValue: 'value' extends keyof PropertyInstance ? true : false = true
void pinsValue

/** An item as `useItems` hands it over: accessors on the item, scalars maybe only on the actor. */
function fakeItem(
  accessors: Record<string, unknown>,
  instances: Record<string, unknown> = {},
  seedUid = '0xseed',
): IItem<any> {
  const propertyInstances = new Map(Object.entries(instances).map(([k, value]) => [k, { value }]))
  return {
    seedUid,
    ...accessors,
    getService: () => ({ getSnapshot: () => ({ context: { propertyInstances } }) }),
  } as unknown as IItem<any>
}

describe('postHasEasDisplaySignal', () => {
  test('an idle actor with empty scalars is not ready', () => {
    expect(postHasEasDisplaySignal(fakeItem({ title: '', summary: '' }))).toBe(false)
  })

  test('a title on the accessor is ready', () => {
    expect(postHasEasDisplaySignal(fakeItem({ title: 'Hello' }))).toBe(true)
  })

  test('a title only in the actor snapshot is ready', () => {
    expect(postHasEasDisplaySignal(fakeItem({ title: '' }, { title: 'Hello' }))).toBe(true)
  })

  test('a summary or html only in the actor snapshot is ready', () => {
    expect(postHasEasDisplaySignal(fakeItem({}, { summary: 'Short' }))).toBe(true)
    expect(postHasEasDisplaySignal(fakeItem({}, { html: '<p>Body</p>' }))).toBe(true)
  })

  test('whitespace in the snapshot does not count', () => {
    expect(postHasEasDisplaySignal(fakeItem({}, { title: '   ', html: '\n' }))).toBe(false)
  })

  test('an empty TipTap doc is not ready; one with text is', () => {
    expect(postHasEasDisplaySignal(fakeItem({ html: {} }))).toBe(false)
    expect(postHasEasDisplaySignal(fakeItem({ html: { type: 'doc', content: [] } }))).toBe(false)
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] }
    expect(postHasEasDisplaySignal(fakeItem({ html: doc }))).toBe(true)
  })

  test('an item without getService reads accessors only', () => {
    const bare = { seedUid: '0xseed', title: '' } as unknown as IItem<any>
    expect(postHasEasDisplaySignal(bare)).toBe(false)
  })
})

describe('publicationHasEasDisplaySignal', () => {
  test('an idle actor with empty scalars is not ready', () => {
    expect(publicationHasEasDisplaySignal(fakeItem({ name: '', description: '', url: '' }))).toBe(false)
  })

  test('a name on the accessor is ready', () => {
    expect(publicationHasEasDisplaySignal(fakeItem({ name: 'The Ledger' }))).toBe(true)
  })

  test('name, description, url or logo only in the actor snapshot is ready', () => {
    for (const key of ['name', 'description', 'url', 'logo']) {
      expect(publicationHasEasDisplaySignal(fakeItem({}, { [key]: 'x' }))).toBe(true)
    }
  })
})
