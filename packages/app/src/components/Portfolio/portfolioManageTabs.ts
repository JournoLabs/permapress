/**
 * PortfolioManage's rules for which tab is open and whether an item is still listed. Nothing here
 * imports the SDK: `clipIds` reads a section's list, which the page binds to Seed items.
 */
import { entryNamesItem, type ListItem } from '~/helpers/portfolioLists'

export const FEATURED_TAB = 'featured'
/** The tab of a section still being created, before it has an id. */
export const NEW_SECTION_TAB = 'new-section'

/** A section being created. `id` is null until the create call answers. */
export type NewSection = { id: string | null } | null

type ClipIds<T> = (section: T) => readonly string[]

/**
 * An item's identity on this page: React keys, row motion, the open tab. Not `listEntryId`: that
 * turns from the local id to the uid when Publish lands, which read as a row leaving and a copy
 * arriving, and remounted the open section's panel mid-Publish.
 */
export function itemKey(item: ListItem): string {
  return item.seedLocalId || item.seedUid || ''
}

/** The section that lists this clip. */
export function sectionOf<T extends ListItem>(
  sections: readonly T[],
  clip: ListItem,
  clipIds: ClipIds<T>,
): T | undefined {
  return sections.find((s) => clipIds(s).some((id) => entryNamesItem(id, clip)))
}

/** Whether a section or Featured still lists this clip. */
export function clipStillListed<T extends ListItem>(
  sections: readonly T[],
  featuredIds: readonly string[],
  clip: ListItem,
  clipIds: ClipIds<T>,
): boolean {
  return (
    sectionOf(sections, clip, clipIds) !== undefined || featuredIds.some((id) => entryNamesItem(id, clip))
  )
}

/**
 * What the open tab shows: the section being created (`onNewTab`), a section (`current`), or
 * Featured (neither). A tab that names nothing here falls back to the first section.
 */
export function openTabOf<T extends ListItem>({
  tab,
  sections,
  hasFeatured,
  newSection,
}: {
  tab: string | null
  sections: readonly T[]
  hasFeatured: boolean
  newSection: NewSection
}): { onNewTab: boolean; current: T | null } {
  const tabSection = sections.find((s) => tab != null && entryNamesItem(tab, s))
  // The new section's tab is open until its item loads (seconds on a new item); without this the
  // panel fell back to the first section and the click looked like it did nothing.
  const onNewTab =
    !!newSection && (tab === NEW_SECTION_TAB || (!!newSection.id && tab === newSection.id && !tabSection))
  const current = onNewTab || (tab === FEATURED_TAB && hasFeatured) ? null : (tabSection ?? sections[0])
  return { onNewTab, current }
}

/** Whether the section being created is among the loaded ones, so its own tab can take over. */
export function newSectionLoaded(newSection: NewSection, sections: readonly ListItem[]): boolean {
  const id = newSection?.id
  return !!id && sections.some((s) => entryNamesItem(id, s))
}

/**
 * The tab once the create call answers: the new section's id, or null when it failed. Another tab
 * opened meanwhile stays open.
 */
export function tabAfterCreate(tab: string | null, id: string | null): string | null {
  return tab === NEW_SECTION_TAB ? id : tab
}
