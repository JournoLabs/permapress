/**
 * Portfolio lists (0205): `Portfolio.sections`, each section's `clips`, and `Portfolio.featured`.
 *
 * Every edit to those lists goes through `setRelationList`. The SDK has no list mutation API and
 * its setter ignores an assignment of the same array instance (`ItemProperty.ts:1452`), so each
 * edit builds a new array. Nothing here imports the SDK at runtime: the app binds `PortfolioStore`
 * to Seed items (`helpers/portfolioStore.ts`), and `scripts/test-portfolio-lists.ts` binds it to an
 * in-memory mock.
 */
import { orderPortfolioClips } from '@permapress/imprint'
import { perfTime } from '~/helpers/perfProfile'
import { relationIds } from '~/helpers/relationIds'

/** At most three clips are featured (0200). */
export const FEATURED_MAX = 3

export const PORTFOLIO_SECTION_DEFAULTS = {
  name: 'Work',
  layout: 'list',
  order: 'date',
} as const

export type PortfolioListName = 'sections' | 'clips' | 'featured'
export type PortfolioChildModelName = 'PortfolioSection' | 'PortfolioClip'

/** The metadata row names the SDK stores these lists under (singular + ref model + `Ids`). */
export const PORTFOLIO_LIST_STORAGE_NAMES: Record<PortfolioListName, string> = {
  sections: 'sectionPortfolioSectionIds',
  clips: 'clipPortfolioClipIds',
  featured: 'featuredPortfolioClipIds',
}

/** The parts of an item property the list helpers use. */
export type ListProperty = {
  value: unknown
  save?: () => Promise<void>
}

/** The parts of a Seed item the list helpers use. A list entry names an item by uid, else local id. */
export type ListItem = {
  seedLocalId?: string
  seedUid?: string
  modelName?: string
}

/** A list property on an item: its row when the item has one, and how to make the row when not. */
export type RelationListField = {
  property: ListProperty | undefined
  create: (ids: string[]) => ListProperty | undefined
}

export type PortfolioStore = {
  field: (item: ListItem, propertyName: PortfolioListName) => RelationListField
  find: (modelName: PortfolioChildModelName, id: string) => Promise<ListItem | undefined>
  /** Value changes waiting to publish on this item, counted as the head counts them. */
  pendingChangeCount: (item: ListItem) => Promise<number>
  /** Sets one text property on a loaded item, such as a section's `order`. */
  setText: (item: ListItem, propertyName: string, value: string) => Promise<void>
}

/** The id a list stores for an item: its uid once published, else its local id. */
export function listEntryId(item: ListItem): string {
  return item.seedUid || item.seedLocalId || ''
}

/** Whether a list entry names this item, by either of its ids. */
export function entryNamesItem(entry: string, item: ListItem): boolean {
  return (
    (!!item.seedLocalId && entry === item.seedLocalId) ||
    (!!item.seedUid && entry.toLowerCase() === item.seedUid.toLowerCase())
  )
}

export function readRelationList(field: RelationListField): string[] {
  return relationIds(field.property?.value)
}

/**
 * The one way a portfolio list is written. Assigns a new array (the setter ignores the same
 * instance), creates the property row when the item has none (as `SelectIdentities` does), and
 * saves.
 */
export async function setRelationList(field: RelationListField, ids: readonly string[]): Promise<string[]> {
  const next = [...ids]
  const property = field.property ?? field.create(next)
  if (!property) throw new Error('Couldn’t create the list property')
  // Assigning starts the save and shows the new order at once.
  property.value = next
  if (typeof property.save === 'function') {
    const save = property.save.bind(property)
    await perfTime('setRelationList.save', () => save(), { length: next.length })
  }
  return next
}

/* ------------------------------------------------------------------ pure list edits */

export function withInsertedAtTop(ids: readonly string[], item: ListItem): string[] {
  return [listEntryId(item), ...ids.filter((id) => !entryNamesItem(id, item))]
}

export function withAppended(ids: readonly string[], item: ListItem): string[] {
  return [...ids.filter((id) => !entryNamesItem(id, item)), listEntryId(item)]
}

export function without(ids: readonly string[], item: ListItem): string[] {
  return ids.filter((id) => !entryNamesItem(id, item))
}

/** Moves the item's entry to `toIndex` (clamped). Unchanged when the item isn't in the list. */
export function withMoved(ids: readonly string[], item: ListItem, toIndex: number): string[] {
  const from = ids.findIndex((id) => entryNamesItem(id, item))
  if (from < 0) return [...ids]
  const next = [...ids]
  const [entry] = next.splice(from, 1)
  const to = Math.max(0, Math.min(next.length, Math.floor(toIndex)))
  next.splice(to, 0, entry!)
  return next
}

/* ------------------------------------------------------------------ edits through the store */

async function edit(
  store: PortfolioStore,
  item: ListItem,
  name: PortfolioListName,
  change: (ids: string[]) => string[],
): Promise<string[]> {
  const field = store.field(item, name)
  return setRelationList(field, change(readRelationList(field)))
}

/** New work sits at the top of its section until the next Publish (0197). */
export function addClipToSection(store: PortfolioStore, section: ListItem, clip: ListItem) {
  return edit(store, section, 'clips', (ids) => withInsertedAtTop(ids, clip))
}

export function addSectionToPortfolio(store: PortfolioStore, portfolio: ListItem, section: ListItem) {
  return edit(store, portfolio, 'sections', (ids) => withAppended(ids, section))
}

/** Reorder within one list: a section's clips, the portfolio's sections, or Featured. */
export function moveInList(
  store: PortfolioStore,
  owner: ListItem,
  name: PortfolioListName,
  item: ListItem,
  toIndex: number,
) {
  return edit(store, owner, name, (ids) => withMoved(ids, item, toIndex))
}

/** Moves a clip to the top of another section. Writes the target first, so a failure never loses it. */
export async function moveClipToSection(
  store: PortfolioStore,
  from: ListItem,
  to: ListItem,
  clip: ListItem,
): Promise<void> {
  if (listEntryId(from) === listEntryId(to)) return
  await addClipToSection(store, to, clip)
  await edit(store, from, 'clips', (ids) => without(ids, clip))
}

export type SetFeaturedResult = { ok: true; featured: string[] } | { ok: false; reason: 'full' }

/** Features a clip (appended) or unfeatures it. Refuses a fourth (0200). */
export async function setClipFeatured(
  store: PortfolioStore,
  portfolio: ListItem,
  clip: ListItem,
  featured: boolean,
): Promise<SetFeaturedResult> {
  const field = store.field(portfolio, 'featured')
  const ids = readRelationList(field)
  const already = ids.some((id) => entryNamesItem(id, clip))
  if (!featured) return { ok: true, featured: await setRelationList(field, without(ids, clip)) }
  if (already) return { ok: true, featured: ids }
  if (ids.length >= FEATURED_MAX) return { ok: false, reason: 'full' }
  return { ok: true, featured: await setRelationList(field, withAppended(ids, clip)) }
}

export type PortfolioRemoval = {
  /** Puts every list it changed back as it was. */
  undo: () => Promise<void>
  /**
   * Once Undo is no longer offered: soft-deletes the clip if it was never published and no
   * portfolio list names it again. A published clip is left alone, never Unpublished (0205).
   */
  settle: (softDelete: (clip: ListItem) => Promise<void>) => Promise<boolean>
}

/** Remove from portfolio: takes the clip out of its sections and Featured (principle 20). */
export async function removeClipFromPortfolio(
  store: PortfolioStore,
  portfolio: ListItem,
  sections: readonly ListItem[],
  clip: ListItem,
): Promise<PortfolioRemoval> {
  const owners: Array<[ListItem, PortfolioListName]> = [
    ...sections.map((s): [ListItem, PortfolioListName] => [s, 'clips']),
    [portfolio, 'featured'],
  ]
  const before: Array<[ListItem, PortfolioListName, string[]]> = []
  for (const [owner, name] of owners) {
    const field = store.field(owner, name)
    const ids = readRelationList(field)
    if (!ids.some((id) => entryNamesItem(id, clip))) continue
    before.push([owner, name, ids])
    await setRelationList(field, without(ids, clip))
  }
  return {
    undo: async () => {
      for (const [owner, name, ids] of before) await setRelationList(store.field(owner, name), ids)
    },
    settle: async (softDelete) => {
      if (clip.seedUid) return false
      const listedAgain = owners.some(([owner, name]) =>
        readRelationList(store.field(owner, name)).some((id) => entryNamesItem(id, clip)),
      )
      if (listedAgain) return false
      await softDelete(clip)
      return true
    },
  }
}

/* ------------------------------------------------------------------ order */

/** Items in the order their list names them. Entries with no loaded item are skipped. */
export function orderByList<T extends ListItem>(ids: readonly string[], items: readonly T[]): T[] {
  const out: T[] = []
  for (const id of ids) {
    const item = items.find((i) => entryNamesItem(id, i))
    if (item && !out.includes(item)) out.push(item)
  }
  return out
}

/**
 * A section ordered by `date` shows newest first, computed here rather than stored (0200). Work
 * added since the last Publish (`isNew`: a clip that is still a draft, since Publish carries draft
 * clips) sits on top in list order, which is the order it was added (0197). Clips without a date
 * keep their list order, after the dated ones. `manual` is the list order.
 */
export function sortSectionClips<T>(
  clips: readonly T[],
  order: unknown,
  datePublished: (clip: T) => unknown,
  isNew?: (clip: T) => boolean,
): T[] {
  if (order !== 'date') return [...clips]
  const fresh = isNew ? clips.filter((clip) => isNew(clip)) : []
  const rest = isNew ? clips.filter((clip) => !isNew(clip)) : [...clips]
  const dated = rest.map((clip) => {
    const value = datePublished(clip)
    return { clip, datePublished: typeof value === 'string' ? value : '' }
  })
  return [...fresh, ...orderPortfolioClips(dated, 'date').map((x) => x.clip)]
}

/**
 * Dragging a row, or Move up / Move down, turns the section's order to `manual` (0200). The new
 * list is the order the author was looking at, with the one move applied.
 */
export function manualOrderAfterMove(
  shown: readonly ListItem[],
  item: ListItem,
  toIndex: number,
): string[] {
  return withMoved(shown.map(listEntryId), item, toIndex)
}

/**
 * Drag a row, or Move up / Move down: the section's list becomes the order shown with the one move
 * applied, and its order turns `manual`. If the order can't be set, the list is put back, so the
 * section is as it was.
 */
export async function reorderClip(
  store: PortfolioStore,
  section: ListItem,
  shown: readonly ListItem[],
  clip: ListItem,
  toIndex: number,
): Promise<void> {
  const field = store.field(section, 'clips')
  const before = readRelationList(field)
  await setRelationList(field, manualOrderAfterMove(shown, clip, toIndex))
  try {
    await store.setText(section, 'order', 'manual')
  } catch (err) {
    await setRelationList(store.field(section, 'clips'), before)
    throw err
  }
}

/* ------------------------------------------------------------------ sections */

/** The section that takes a removed section's clips: the one to its left, else to its right. */
export function neighbourSection<T extends ListItem>(sections: readonly T[], section: ListItem): T | undefined {
  const i = sections.findIndex((s) => listEntryId(s) === listEntryId(section))
  if (i < 0) return undefined
  return sections[i - 1] ?? sections[i + 1]
}

export type SectionRemoval = {
  /** Where the clips went. */
  neighbour: ListItem
  movedCount: number
  /** Puts the section back where it was, with its clips, and the neighbour's list as it was. */
  undo: () => Promise<void>
  /**
   * Once Undo is no longer offered: soft-deletes the section if it was never published and the
   * portfolio doesn't list it again. A published section is left alone.
   */
  settle: (softDelete: (section: ListItem) => Promise<void>) => Promise<boolean>
}

export type RemoveSectionResult = { ok: true; removal: SectionRemoval } | { ok: false; reason: 'last' | 'missing' }

/**
 * Remove section (0200): its clips move to the end of a neighbour, and the portfolio stops listing
 * it. A portfolio always keeps one section. Writes the neighbour first, so a failure never loses a
 * clip.
 */
export async function removeSectionFromPortfolio(
  store: PortfolioStore,
  portfolio: ListItem,
  sections: readonly ListItem[],
  section: ListItem,
): Promise<RemoveSectionResult> {
  if (sections.length < 2) return { ok: false, reason: 'last' }
  const neighbour = neighbourSection(sections, section)
  if (!neighbour) return { ok: false, reason: 'missing' }

  const sectionsField = store.field(portfolio, 'sections')
  const sectionsBefore = readRelationList(sectionsField)
  const clipsField = store.field(section, 'clips')
  const moving = readRelationList(clipsField)
  const neighbourField = store.field(neighbour, 'clips')
  const neighbourBefore = readRelationList(neighbourField)

  const landing = [...neighbourBefore]
  for (const id of moving) {
    if (!landing.some((x) => x.toLowerCase() === id.toLowerCase())) landing.push(id)
  }
  if (moving.length) await setRelationList(neighbourField, landing)
  await setRelationList(sectionsField, without(sectionsBefore, section))

  return {
    ok: true,
    removal: {
      neighbour,
      movedCount: moving.length,
      undo: async () => {
        await setRelationList(store.field(portfolio, 'sections'), sectionsBefore)
        if (moving.length) await setRelationList(store.field(neighbour, 'clips'), neighbourBefore)
      },
      settle: async (softDelete) => {
        if (section.seedUid) return false
        const listedAgain = readRelationList(store.field(portfolio, 'sections')).some((id) =>
          entryNamesItem(id, section),
        )
        if (listedAgain) return false
        await softDelete(section)
        return true
      },
    },
  }
}

/* ------------------------------------------------------------------ the orphan sweep */

/** A draft younger than this is never swept: it may be mid-add, or inside another tab's Undo. */
export const ORPHAN_MIN_AGE_MS = 10 * 60 * 1000

/**
 * Every id named by these stored list values (`clips` and `featured` rows, or `sections` rows, any
 * version, any portfolio on the device, trashed or deleted ones too), lowercased.
 */
export function namedIdsInListValues(values: readonly unknown[]): Set<string> {
  const named = new Set<string>()
  for (const value of values) {
    for (const id of relationIds(value)) named.add(id.toLowerCase())
  }
  return named
}

/**
 * Clip or section drafts that no list names: what a Remove leaves behind when the tab closes
 * inside the Undo window, or a section whose portfolio failed to create. Only never-published
 * drafts older than `minAgeMs`; a published item is never swept.
 */
export function orphanedDrafts<T extends ListItem & { createdAt?: number }>(
  drafts: readonly T[],
  named: ReadonlySet<string>,
  now: number,
  minAgeMs = ORPHAN_MIN_AGE_MS,
): T[] {
  return drafts.filter((draft) => {
    if (draft.seedUid) return false
    if (!draft.seedLocalId) return false
    if (named.has(draft.seedLocalId.toLowerCase())) return false
    if (typeof draft.createdAt !== 'number' || now - draft.createdAt < minAgeMs) return false
    return true
  })
}

/* ------------------------------------------------------------------ the publish graph */

export type PortfolioPublishGraph = {
  sections: ListItem[]
  clips: ListItem[]
  /** Published sections and clips with pending changes: Publish runs these before the portfolio. */
  editedPublished: ListItem[]
  /** Their pending changes, added to the portfolio's own count. */
  editedPublishedChangeCount: number
}

/**
 * Walks portfolio → sections → clips (and Featured), each item once. The SDK publishes related
 * drafts with the portfolio but skips related items that already have a uid, edited or not
 * (seed-publish-dirty-graph.md), so those are collected here.
 *
 * An aborted `signal` stops the walk before its next read and rejects with the signal's reason. The
 * read already under way still finishes; each pending-change count can take seconds while a
 * Publish is writing.
 */
export async function collectPortfolioPublishGraph(
  store: PortfolioStore,
  portfolio: ListItem,
  signal?: AbortSignal,
): Promise<PortfolioPublishGraph> {
  const sections: ListItem[] = []
  const clips: ListItem[] = []
  const seen = new Set<string>()
  const load = async (modelName: PortfolioChildModelName, id: string, into: ListItem[]) => {
    const key = id.toLowerCase()
    if (seen.has(key)) return undefined
    seen.add(key)
    signal?.throwIfAborted()
    const item = await store.find(modelName, id)
    if (!item) return undefined
    if (item.seedLocalId) seen.add(item.seedLocalId.toLowerCase())
    if (item.seedUid) seen.add(item.seedUid.toLowerCase())
    if (!into.includes(item)) into.push(item)
    return item
  }

  for (const id of readRelationList(store.field(portfolio, 'sections'))) {
    const section = await load('PortfolioSection', id, sections)
    if (!section) continue
    for (const clipId of readRelationList(store.field(section, 'clips'))) {
      await load('PortfolioClip', clipId, clips)
    }
  }
  for (const id of readRelationList(store.field(portfolio, 'featured'))) {
    await load('PortfolioClip', id, clips)
  }

  const editedPublished: ListItem[] = []
  let editedPublishedChangeCount = 0
  for (const item of [...sections, ...clips]) {
    if (!item.seedUid) continue
    signal?.throwIfAborted()
    const count = await store.pendingChangeCount(item)
    if (count > 0) {
      editedPublished.push(item)
      editedPublishedChangeCount += count
    }
  }
  signal?.throwIfAborted()
  return { sections, clips, editedPublished, editedPublishedChangeCount }
}
