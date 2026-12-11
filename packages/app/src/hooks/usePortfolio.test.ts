import { describe, expect, mock, test } from 'bun:test'

/** A PortfolioSection as the schema stores it since 0209: name, layout, order, clips. */
const sections: Record<string, Record<string, unknown>> = {
  grid: { name: 'Features', layout: 'grid', order: 'manual' },
  gallery: { name: 'Photos', layout: 'gallery', order: 'date' },
  legacy: { name: 'Before 0209', view: 'grid', order: 'date' },
}

mock.module('@seedprotocol/react', () => ({
  useItemProperty: ({ seedLocalId, propertyName }: { seedLocalId?: string; propertyName: string }) => {
    const record = sections[seedLocalId ?? '']
    return { property: record && propertyName in record ? { value: record[propertyName] } : undefined }
  },
  useItems: () => ({ items: [] }),
  useLiveQuery: () => undefined,
}))

describe('useSectionFields, which Preview reads sections through', () => {
  test('a section stored with layout grid reads as grid (G12-01)', async () => {
    const { useSectionFields } = await import('./usePortfolio')
    expect(useSectionFields({ seedLocalId: 'grid', seedUid: undefined })).toEqual({
      name: 'Features',
      view: 'grid',
      order: 'manual',
    })
  })

  test('gallery reads as gallery', async () => {
    const { useSectionFields } = await import('./usePortfolio')
    expect(useSectionFields({ seedLocalId: 'gallery', seedUid: undefined }).view).toBe('gallery')
  })

  test('a section that still holds view reads as List, as 0209 says', async () => {
    const { useSectionFields } = await import('./usePortfolio')
    expect(useSectionFields({ seedLocalId: 'legacy', seedUid: undefined }).view).toBe('list')
  })
})
