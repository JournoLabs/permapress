import type { PublishProcessRecord } from '@seedprotocol/publish'

/**
 * Permapress route for the item associated with a publish process row, or null if unknown. Each
 * model opens the page its own list opens: a post its editor, the others their manage page.
 */
export function publishRecordItemHref(record: PublishProcessRecord): string | null {
  const id = record.seedLocalId
  if (!id) return null
  switch (record.modelName) {
    case 'Post':
      return `/posts/${id}/edit`
    case 'Identity':
      return `/identities/${id}`
    case 'Publication':
      return `/publications/${id}`
    case 'Portfolio':
      return `/portfolios/${id}`
    default:
      return null
  }
}
