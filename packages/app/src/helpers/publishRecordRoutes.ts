import type { PublishProcessRecord } from '@seedprotocol/publish'

/** The app's page for a post. imprint's `postPath` is its public page. */
export const postEditPath = (id: string) => `/posts/${id}/edit`

/**
 * Permapress route for the item associated with a publish process row, or null if unknown. Each
 * model opens the page its own list opens: a post its editor, the others their manage page.
 */
export function publishRecordItemHref(record: PublishProcessRecord): string | null {
  const id = record.seedLocalId
  if (!id) return null
  switch (record.modelName) {
    case 'Post':
      return postEditPath(id)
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
