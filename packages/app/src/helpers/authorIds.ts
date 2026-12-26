import { entryNamesItem, withAppended, without, type ListItem } from '~/helpers/portfolioLists'

/**
 * Edits to a post's `authors`, on the ids it stores. An id this device can't match to an identity
 * (another wallet's, or one not synced yet) is still an author, so it stays until it is removed.
 */

/** Adds the identity, or takes it off when either of its ids is there. */
export function toggleAuthor(ids: readonly string[], identity: ListItem): string[] {
  return ids.some((id) => entryNamesItem(id, identity)) ? without(ids, identity) : withAppended(ids, identity)
}

/** One author as the picker draws it; `identity` is null for an id that matches none. */
export type AuthorEntry<T extends ListItem> = { id: string; identity: T | null }

/** The stored authors in order, each once, whichever of its ids names it. */
export function authorEntries<T extends ListItem>(ids: readonly string[], identities: readonly T[]): AuthorEntry<T>[] {
  const entries: AuthorEntry<T>[] = []
  for (const id of ids) {
    const identity = identities.find((i) => entryNamesItem(id, i)) ?? null
    const listed = entries.some((e) => (identity ? e.identity === identity : e.id.toLowerCase() === id.toLowerCase()))
    if (!listed) entries.push({ id, identity })
  }
  return entries
}

/** The list without this author. */
export function removeAuthor(ids: readonly string[], { id, identity }: AuthorEntry<ListItem>): string[] {
  return identity ? without(ids, identity) : ids.filter((x) => x.toLowerCase() !== id.toLowerCase())
}
