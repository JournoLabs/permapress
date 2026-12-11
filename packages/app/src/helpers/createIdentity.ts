import { createNewItem } from '@seedprotocol/sdk'

const EMPTY_IDENTITY_DRAFT = {
  modelName: 'Identity',
  name: '',
  displayName: '',
  profile: '',
  avatarImage: '',
  coverImage: '',
} as const

/**
 * Creates an Identity seed and returns its local id. The Identities list and the feed map both
 * create through here; the feed map may pass a name from the RSS author string and stay on the map.
 * The name goes in `displayName` only, the field the form edits and readers try first. `name` stays
 * empty, so a cleared display name never falls back to the name the seed was made with.
 * A failed create rejects: the SDK writes the seed in one outbox transaction, so there is no
 * half-made seed to recover, and the newest seed of the type may be another create's.
 */
export async function createIdentity(
  input?: { displayName?: string },
): Promise<{ seedLocalId: string }> {
  const displayName = input?.displayName?.trim() ?? ''
  const { seedLocalId } = await createNewItem({ ...EMPTY_IDENTITY_DRAFT, displayName })
  if (!seedLocalId) {
    throw new Error('Failed to create identity')
  }
  return { seedLocalId }
}
