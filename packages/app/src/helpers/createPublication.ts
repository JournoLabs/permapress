import { createNewItem } from '@seedprotocol/sdk'

/** Empty list columns are stored as JSON in metadata (see SDK list property handling). */
const EMPTY_PUBLICATION_DRAFT = {
  modelName: 'Publication',
  name: '',
  description: '',
  url: '',
  logo: '',
  coverImage: '',
  admins: '[]',
  staff: '[]',
} as const

/**
 * Creates a Publication seed in the DB and returns its local id.
 * The feed map may pass a name and stay on it (0110). Other callers may still route to manage.
 * Seeds list fields with empty JSON arrays so metadata insert does not fail on undefined list values.
 * A failed create rejects: the SDK writes the seed in one outbox transaction, so there is no
 * half-made seed to recover, and the newest seed of the type may be another create's.
 */
export async function createPublication(
  input?: { name?: string },
): Promise<{ seedLocalId: string }> {
  const { seedLocalId } = await createNewItem({
    ...EMPTY_PUBLICATION_DRAFT,
    name: input?.name?.trim() ?? '',
  })
  if (!seedLocalId) {
    throw new Error('Failed to create publication')
  }
  return { seedLocalId }
}
