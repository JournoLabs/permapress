import { useLiveQuery } from 'dexie-react-hooks'
import { failureToast, undoAfterToast } from '~/helpers/toast'
import { db } from '~/db'
import { writeAppState } from '~/helpers/appState'
import { AppStateKey } from '~/helpers/constants'

export interface TrashEntry {
  seedLocalId: string
  seedUid?: string
}

type TrashValue = {
  posts: TrashEntry[]
  identities: TrashEntry[]
  publications: TrashEntry[]
  portfolios: TrashEntry[]
}

export type TrashModel = 'Post' | 'Identity' | 'Publication' | 'Portfolio'

/** Where each model's entries sit in the stored Trash value. */
export const TRASH_KEYS: Record<TrashModel, keyof TrashValue> = {
  Post: 'posts',
  Identity: 'identities',
  Publication: 'publications',
  Portfolio: 'portfolios',
}

type SeedIds = { seedLocalId?: string; seedUid?: string }

/**
 * An entry names an item when their local ids agree, or when the uid (else local id) each would
 * be listed under agrees. The second covers an entry stored by uid for an item this device knows
 * only from EAS.
 */
export const entryMatchesItem = (entry: TrashEntry, item: SeedIds): boolean => {
  if (entry.seedLocalId && entry.seedLocalId === item.seedLocalId) return true
  const entryId = entry.seedUid || entry.seedLocalId
  return Boolean(entryId) && entryId === (item.seedUid || item.seedLocalId)
}

const readTrash = async (): Promise<TrashValue> => {
  const record = await db.appState.where({ key: AppStateKey.Trash }).first()
  const value = (record?.value ?? {}) as Partial<TrashValue>
  return {
    posts: value.posts ?? [],
    identities: value.identities ?? [],
    publications: value.publications ?? [],
    portfolios: value.portfolios ?? [],
  }
}

const writeTrashArray = async (
  modelName: TrashModel,
  next: (entries: TrashEntry[]) => TrashEntry[],
): Promise<void> => {
  const trash = await readTrash()
  const key = TRASH_KEYS[modelName]
  await writeAppState(AppStateKey.Trash, { ...trash, [key]: next(trash[key]) })
}

const addToTrash = (modelName: TrashModel, item: SeedIds): Promise<void> =>
  writeTrashArray(modelName, (entries) =>
    entries.some((e) => entryMatchesItem(e, item))
      ? entries
      : [...entries, { seedLocalId: item.seedLocalId || '', seedUid: item.seedUid }],
  )

export const removeFromTrash = (modelName: TrashModel, item: SeedIds): Promise<void> =>
  writeTrashArray(modelName, (entries) => entries.filter((e) => !entryMatchesItem(e, item)))

/**
 * Move to trash, as the author does it (0159): it happens at once, and a toast offers Undo for 6 s,
 * which takes it back out. Returns false if it couldn't be moved, so a page doesn't navigate away.
 */
export const moveToTrash = async (modelName: TrashModel, item: SeedIds): Promise<boolean> => {
  try {
    await addToTrash(modelName, item)
  } catch (err) {
    console.warn('Move to trash failed', err)
    failureToast('Couldn’t move this to trash. Nothing changed.')
    return false
  }
  undoAfterToast({
    text: 'Moved to trash.',
    undo: () => removeFromTrash(modelName, item),
    undoFailed: 'Couldn’t take it back out of Trash. You can restore it from the Trash page.',
  })
  return true
}

/**
 * Whether this item is in the trash list for its model only.
 * (Do not treat a Post as trashed because an Identity/Publication trash entry shares the same id string.)
 */
export const isInTrash = (
  modelName: TrashModel,
  item: SeedIds,
  trash: TrashValue | null | undefined,
): boolean => Boolean(trash?.[TRASH_KEYS[modelName]].some((e) => entryMatchesItem(e, item)))

// The last answer, kept across mounts: a page the author comes back to draws with it while Dexie
// answers again, instead of blanking its list for a frame.
let lastTrash: TrashValue | undefined

/**
 * Undefined until Dexie has answered once this session, so a list can wait instead of drawing trashed
 * rows first. After that, a remount starts from the last answer.
 */
export const useTrashItems = (): TrashValue | undefined => {
  return useLiveQuery(
    async () => {
      lastTrash = await readTrash()
      return lastTrash
    },
    [],
    lastTrash,
  )
}
