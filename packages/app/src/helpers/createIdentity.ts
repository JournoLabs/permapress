import { createNewItem } from '@seedprotocol/sdk'
import { setAndSave, type SavableProperty } from '~/helpers/propertySave'

const EMPTY_IDENTITY_DRAFT = {
  modelName: 'Identity',
  name: '',
  displayName: '',
  profile: '',
  avatarImage: '',
  coverImage: '',
} as const

/** What this page made, by local id. A list read from the database shows a new draft a moment later. */
const made = new Map<string, { displayName: string; keptFor?: string }>()
export const madeIdentity = (ref: string) => made.get(ref)

/**
 * Creates an Identity seed and returns its local id. The Identities list and the feed map both
 * create through here; the feed map may pass a name from the RSS author string and stay on the map.
 * The name goes in `displayName` only, the field the form edits and readers try first. `name` stays
 * empty, so a cleared display name never falls back to the name the seed was made with.
 * A failed create rejects: the SDK writes the seed in one outbox transaction, so there is no
 * half-made seed to recover, and the newest seed of the type may be another create's.
 * `keptFor` makes it a stand-in (0246): the ref of the publication that keeps it.
 */
export async function createIdentity(
  input?: { displayName?: string; keptFor?: string },
): Promise<{ seedLocalId: string }> {
  const displayName = input?.displayName?.trim() ?? ''
  const { seedLocalId } = await createNewItem({
    ...EMPTY_IDENTITY_DRAFT,
    displayName,
    ...(input?.keptFor ? { keptFor: input.keptFor } : {}),
  })
  if (!seedLocalId) {
    throw new Error('Failed to create identity')
  }
  made.set(seedLocalId, { displayName, keptFor: input?.keptFor })
  return { seedLocalId }
}

/**
 * Points a draft stand-in at the publication it is published for (0246). The publication may be
 * chosen, or published, after the draft was made. A published stand-in is left alone. Throws rather
 * than let one publish with no publication keeping it, since that can't be undone.
 */
export async function keepStandInFor(item: unknown, publicationUid: string | undefined): Promise<void> {
  const draft = item as { seedUid?: string; allProperties?: Record<string, SavableProperty | undefined> }
  if (draft.seedUid) return
  const property = draft.allProperties?.keptFor
  if (!property || !publicationUid) throw new Error('Couldn’t set which publication keeps this stand-in.')
  if (property.value !== publicationUid) await setAndSave(property, publicationUid)
}
