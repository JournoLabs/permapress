import { BaseDb, Item, createNewItem, metadata } from '@seedprotocol/sdk'
import { and, eq, inArray, or } from 'drizzle-orm'
import {
  PORTFOLIO_LIST_STORAGE_NAMES,
  PORTFOLIO_SECTION_DEFAULTS,
  addClipToSection,
  addSectionToPortfolio,
  entryNamesItem,
  listEntryId,
  moveClipToSection,
  namedIdsInListValues,
  orphanedDrafts,
  removeClipFromPortfolio,
  readRelationList,
  removeSectionFromPortfolio,
  type ListItem,
} from '~/helpers/portfolioLists'
import { findItem, itemValue, portfolioStore, preloadItem, relationListField, setItemValue } from '~/helpers/portfolioStore'
import { GALLERY_NEEDS, listIfNoImage, listIfNoImageAndSay } from '~/helpers/portfolioGallery'
import { titleFromFileName, titleFromSlug, type FileKind } from '~/helpers/portfolioWork'
import { relationIds } from '~/helpers/relationIds'
import { attempt, failureToast, outcomeToast, undoAfterToast } from '~/helpers/toast'
import { perfTime } from '~/helpers/perfProfile'
import { addWorkRunning } from '~/services/addPortfolioWork/addPortfolioWorkRuns'

/** Empty list columns are stored as JSON in metadata (see SDK list property handling). */
const EMPTY_PORTFOLIO_DRAFT = {
  modelName: 'Portfolio',
  name: '',
  description: '',
  url: '',
  logo: '',
  coverImage: '',
  admins: '[]',
  staff: '[]',
  sections: '[]',
  featured: '[]',
} as const

/** The text fields a clip is created with; files, images and the saved copy are set later. */
export type PortfolioClipFields = Partial<
  Record<
    | 'url'
    | 'title'
    | 'kind'
    | 'outlet'
    | 'role'
    | 'note'
    | 'datePublished'
    | 'savedAt'
    | 'duration'
    | 'width'
    | 'height'
    | 'pages'
    | 'postVersion',
    string
  >
> & { post?: string }

function createItem(modelName: string, values: Record<string, unknown>) {
  return perfTime(`createNewItem(${modelName})`, () => createNewItem({ ...values, modelName }))
}

async function createSectionItem(name: string): Promise<string> {
  const { seedLocalId } = await createItem('PortfolioSection', {
    ...PORTFOLIO_SECTION_DEFAULTS,
    name,
    clips: '[]',
  })
  if (!seedLocalId) throw new Error('Failed to create portfolio section')
  preloadItem('PortfolioSection', seedLocalId)
  return seedLocalId
}

/**
 * Creates a Portfolio seed in the DB and returns its local id for routing. It starts with one
 * section, *Work* (list view, date order), which `sections` names (0205).
 * Seeds list fields with empty JSON arrays so metadata insert does not fail on undefined list values.
 * A failed create rejects: the SDK writes the seed in one outbox transaction, so there is no
 * half-made seed to recover, and the newest seed of the type may be another create's.
 */
export async function createPortfolio(): Promise<{ seedLocalId: string }> {
  return perfTime('createPortfolio', createPortfolioUntimed)
}

async function createPortfolioUntimed(): Promise<{ seedLocalId: string }> {
  const sectionLocalId = await createSectionItem(PORTFOLIO_SECTION_DEFAULTS.name)
  try {
    const { seedLocalId } = await createItem('Portfolio', {
      ...EMPTY_PORTFOLIO_DRAFT,
      sections: JSON.stringify([sectionLocalId]),
    })
    if (!seedLocalId) throw new Error('Failed to create portfolio')
    preloadItem('Portfolio', seedLocalId)
    return { seedLocalId }
  } catch (err) {
    // No portfolio lists the section, so take it out again. If that fails too, the sweep finds it.
    await findItem('PortfolioSection', sectionLocalId)
      .then(softDelete)
      .catch((cleanup) => console.warn('Removing the new portfolio’s section failed', cleanup))
    throw err
  }
}

/**
 * Adds a section, last in the portfolio's list, in list view and date order. `portfolio` is a
 * loaded item (`useItem`, `Item.find`).
 */
export async function createPortfolioSection(
  portfolio: ListItem,
  name: string,
): Promise<{ seedLocalId: string }> {
  return perfTime('createPortfolioSection', async () => {
    const seedLocalId = await createSectionItem(name.trim())
    await perfTime('addSectionToPortfolio', () =>
      addSectionToPortfolio(portfolioStore, portfolio, { seedLocalId, modelName: 'PortfolioSection' }),
    )
    return { seedLocalId }
  })
}

/** Adds a clip at the top of the section (0197). `section` is a loaded item. */
export async function createPortfolioClip(
  section: ListItem,
  fields: PortfolioClipFields,
): Promise<{ seedLocalId: string }> {
  return perfTime('createPortfolioClip', async () => {
    const { seedLocalId } = await createItem('PortfolioClip', fields)
    if (!seedLocalId) throw new Error('Failed to create portfolio clip')
    preloadItem('PortfolioClip', seedLocalId)
    await perfTime('addClipToSection', () =>
      addClipToSection(portfolioStore, section, { seedLocalId, modelName: 'PortfolioClip' }),
    )
    return { seedLocalId }
  })
}

/**
 * Soft-deletes a loaded item (Seed's `destroy`). Throws when the value has no `destroy`, so a
 * delete is never skipped without an error.
 */
export async function softDelete(item: unknown): Promise<void> {
  const destroy = (item as { destroy?: unknown } | null | undefined)?.destroy
  if (typeof destroy !== 'function') {
    const id = (item as ListItem | null | undefined)?.seedLocalId ?? 'item'
    throw new Error(`${id} has no destroy`)
  }
  await destroy.call(item)
}

/**
 * The `kept` tail of a removal's Undo toast: soft-deletes what the removal took out that was
 * never published. `label` names it in the warning when that fails.
 */
function settleAfterUndo(
  removal: { settle: (softDelete: (item: ListItem) => Promise<void>) => Promise<boolean> },
  label: string,
): () => void {
  return () => {
    void removal.settle(softDelete).catch((err) => console.warn(`Removing the unpublished ${label} failed`, err))
  }
}

/** The clips Add work isn't still reading. The rest are checked when their read ends (0340). */
async function settledClips(clipIds: readonly string[]): Promise<string[]> {
  const reading = await Promise.all(clipIds.map(addWorkRunning))
  return clipIds.filter((_, i) => !reading[i])
}

/** *Moved to Photos.*, or that and that Photos now shows as List (0340). */
const landedIn = (name: string, listed: boolean) =>
  listed ? `${name}, which now shows as List. ${GALLERY_NEEDS}` : `${name}.`

/**
 * Remove from portfolio (0205, principle 20): the clip leaves its sections and Featured at once,
 * and a toast offers Undo for 6 s. When the toast closes without Undo, a clip that was never
 * published is soft-deleted; a published one is left as it is, never Unpublished. Returns false
 * if the lists couldn't be changed.
 */
export async function removeFromPortfolio(
  portfolio: ListItem,
  sections: readonly ListItem[],
  clip: ListItem,
): Promise<boolean> {
  let removal: Awaited<ReturnType<typeof removeClipFromPortfolio>>
  try {
    removal = await removeClipFromPortfolio(portfolioStore, portfolio, sections, clip)
  } catch (err) {
    console.warn('Remove from portfolio failed', err)
    failureToast('Couldn’t remove that from the portfolio.')
    return false
  }
  undoAfterToast({
    text: 'Removed from portfolio.',
    undo: async () => {
      await removal.undo()
      // The section may have been made a Gallery since.
      for (const section of sections) {
        if (!readRelationList(relationListField(section, 'clips')).some((id) => entryNamesItem(id, clip))) continue
        await listIfNoImageAndSay(section, await settledClips([listEntryId(clip)]))
      }
    },
    undoFailed: 'Couldn’t put it back. Add it again from Add work.',
    kept: settleAfterUndo(removal, 'clip'),
  })
  return true
}

/**
 * Moves a clip to the top of another section, from a drop on a tab or the sheet's Section field.
 * Says where it went, or that it stayed, and shows a Gallery as List when the clip has no image
 * (0340). Returns whether it moved.
 */
export async function moveToSection(from: ListItem, to: ListItem, clip: ListItem, toName: string): Promise<boolean> {
  const moved = await attempt(
    'Move to section',
    'Couldn’t move that to the other section. It is where it was.',
    async () => {
      await moveClipToSection(portfolioStore, from, to, clip)
      return true
    },
  )
  if (!moved) return false
  const listed = await listIfNoImage(to, await settledClips([listEntryId(clip)]))
  // Undefined: the switch failed, and its toast says so.
  if (listed !== undefined) outcomeToast(`Moved to ${landedIn(toName, listed)}`)
  return true
}

/**
 * Adds one clip per link, on top of the section in the order pasted (0197). Each starts as a page
 * titled from its slug, so the row holds its URL before anything is fetched. Returns the new
 * clips' local ids in the order pasted.
 */
export async function addWorkToSection(section: ListItem, urls: readonly string[]): Promise<string[]> {
  const created: string[] = []
  // Each add goes on top, so the last link is created first.
  for (const url of [...urls].reverse()) {
    const { seedLocalId } = await createPortfolioClip(section, { url, kind: 'page', title: titleFromSlug(url) })
    created.unshift(seedLocalId)
  }
  return created
}

/** Adds one clip per dropped file, on top of the section in the order dropped (0197). */
export async function addFilesToSection(
  section: ListItem,
  files: ReadonlyArray<{ file: File; kind: FileKind }>,
): Promise<string[]> {
  const created: string[] = []
  for (const { file, kind } of [...files].reverse()) {
    const { seedLocalId } = await createPortfolioClip(section, { kind, title: titleFromFileName(file.name) })
    created.unshift(seedLocalId)
  }
  return created
}

/**
 * Adds one of the author's posts on top of the section (0197, 0205): a clip of kind `post` naming
 * the post and pinning the version given (0134). No saved copy (0199). The title is left empty so
 * the card prints the pinned version's own; the date is set so the clip takes its place in date
 * order. A post brings no image, so a Gallery section shows as List (0340). Returns the new clip's
 * local id.
 */
export async function addPostToSection(
  section: ListItem,
  post: { seedUid: string; versionUid: string; datePublished: string },
): Promise<string> {
  const { seedLocalId } = await createPortfolioClip(section, {
    kind: 'post',
    post: post.seedUid,
    postVersion: post.versionUid,
    ...(post.datePublished ? { datePublished: post.datePublished } : {}),
  })
  await listIfNoImageAndSay(section, [seedLocalId])
  return seedLocalId
}

/** Every clip URL in these sections, for Add work's duplicate check (0197). */
export async function portfolioClipUrls(sections: readonly ListItem[]): Promise<string[]> {
  const ids = sections.flatMap((section) => readRelationList(relationListField(section, 'clips')))
  const clips = await Promise.all(ids.map((id) => portfolioStore.find('PortfolioClip', id)))
  return clips
    .map((clip) => {
      const url = itemValue(clip, 'url')
      return typeof url === 'string' ? url : ''
    })
    .filter(Boolean)
}

/** Every post these sections' clips name, for *Your posts*: a post is added once (0197). */
export async function portfolioClipPosts(sections: readonly ListItem[]): Promise<string[]> {
  const ids = sections.flatMap((section) => readRelationList(relationListField(section, 'clips')))
  const clips = await Promise.all(ids.map((id) => portfolioStore.find('PortfolioClip', id)))
  // A relation's row may be stored as `postId`.
  return clips.flatMap((clip) => relationIds(itemValue(clip, 'post') ?? itemValue(clip, 'postId')))
}

/**
 * Remove section (0200): its clips move to a neighbour, with Undo (principle 20). A section that
 * was never published is soft-deleted when the toast closes without Undo. A Gallery neighbour that
 * gains an item with no image shows as List (0340), and Undo makes it a Gallery again unless the
 * author has chosen another view since.
 */
export async function removePortfolioSection(
  portfolio: ListItem,
  sections: readonly ListItem[],
  section: ListItem,
  names: { section: string; neighbour: (neighbour: ListItem) => string },
): Promise<ListItem | null> {
  let result: Awaited<ReturnType<typeof removeSectionFromPortfolio>>
  try {
    result = await removeSectionFromPortfolio(portfolioStore, portfolio, sections, section)
  } catch (err) {
    console.warn('Remove section failed', err)
    failureToast('Couldn’t remove that section. Nothing changed.')
    return null
  }
  if (!result.ok) return null
  const { removal } = result
  const moved = removal.movedCount
  const movedIds = readRelationList(relationListField(section, 'clips'))
  const listed = await listIfNoImage(removal.neighbour, await settledClips(movedIds))
  undoAfterToast({
    text: moved
      ? `Removed ${names.section}. Its ${moved === 1 ? 'item' : `${moved} items`} moved to ${landedIn(names.neighbour(removal.neighbour), !!listed)}`
      : `Removed ${names.section}.`,
    undo: async () => {
      await removal.undo()
      if (listed && itemValue(removal.neighbour, 'layout') === 'list') {
        await setItemValue(removal.neighbour, 'layout', 'gallery')
      }
    },
    undoFailed: 'Couldn’t put the section back. Its items are in the section next to it.',
    kept: settleAfterUndo(removal, 'section'),
  })
  return removal.neighbour
}

/* ------------------------------------------------------------------ repairs when manage opens */

/** Runs `fn` holding a lock shared by every tab of this origin, where the browser has Web Locks. */
async function withTabLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (!locks?.request) return fn()
  return locks.request(name, fn) as Promise<T>
}

/** Stored `sections` rows of this portfolio, read from the DB rather than a possibly unhydrated item. */
async function storedSectionsValues(portfolio: ListItem): Promise<unknown[]> {
  const db = BaseDb.getAppDb()
  if (!db) throw new Error('The database isn’t ready')
  const owner = [
    portfolio.seedLocalId ? eq(metadata.seedLocalId, portfolio.seedLocalId) : undefined,
    portfolio.seedUid ? eq(metadata.seedUid, portfolio.seedUid) : undefined,
  ].filter((c) => c != null)
  if (!owner.length) return []
  const rows = await db
    .select({ value: metadata.propertyValue })
    .from(metadata)
    .where(
      and(
        inArray(metadata.propertyName, ['sections', PORTFOLIO_LIST_STORAGE_NAMES.sections]),
        or(...owner),
      ),
    )
  return rows.map((r) => r.value)
}

const sectionRepairs = new Map<string, Promise<boolean>>()

/**
 * Portfolios made before Phase 1 have an empty `sections` list. The first time one's manage page
 * opens, it gets a *Work* section, once: one run per portfolio per page load (StrictMode runs
 * effects twice), under a lock across tabs, and only when no stored row of the portfolio names a
 * section. Returns whether it made one.
 */
export function ensurePortfolioHasSection(portfolio: ListItem): Promise<boolean> {
  const key = portfolio.seedLocalId || portfolio.seedUid
  if (!key) return Promise.resolve(false)
  const running = sectionRepairs.get(key)
  if (running) return running
  const run = withTabLock(`permapress:portfolio-sections:${key}`, async () => {
    const stored = await storedSectionsValues(portfolio)
    if (stored.some((value) => relationIds(value).length > 0)) return false
    await createPortfolioSection(portfolio, PORTFOLIO_SECTION_DEFAULTS.name)
    return true
  }).catch((err) => {
    console.warn('Giving the portfolio a Work section failed', err)
    sectionRepairs.delete(key)
    return false
  })
  sectionRepairs.set(key, run)
  return run
}

let orphanSweep: Promise<number> | null = null

/** Ids named by stored rows of these list properties, across every item on this device. */
async function namedInStoredLists(names: readonly string[]): Promise<Set<string>> {
  const db = BaseDb.getAppDb()
  if (!db) throw new Error('The database isn’t ready')
  const rows = await db
    .select({ value: metadata.propertyValue })
    .from(metadata)
    .where(inArray(metadata.propertyName, [...names]))
  return namedIdsInListValues(rows.map((r) => r.value))
}

/** The author's drafts of this model that `named` doesn't hold. */
async function orphansOf(modelName: 'PortfolioClip' | 'PortfolioSection', named: Set<string>) {
  // Drafts only (no `includeEas`), the author's, not already deleted.
  const drafts = await Item.all(modelName, false, { addressFilter: 'owned' })
  return orphanedDrafts(drafts, named, Date.now())
}

/**
 * The orphan sweep. A removed clip or section that was never published is soft-deleted when its
 * Undo toast closes; if the tab closes first, it stays as a draft no list names. A section whose
 * portfolio failed to create is another. When a manage page opens (once per page load), this
 * soft-deletes the author's PortfolioClip drafts that no stored `clips` or `featured` row names,
 * in any version of any portfolio on this device (trashed and deleted ones included), older than
 * `ORPHAN_MIN_AGE_MS`. PortfolioSection drafts that no stored `sections` row names are logged,
 * not removed. Published items are never touched. Returns how many it removed.
 */
export function sweepOrphanedDrafts(): Promise<number> {
  orphanSweep ??= withTabLock('permapress:portfolio-orphan-sweep', async () => {
    const clipIds = await namedInStoredLists([
      'clips',
      PORTFOLIO_LIST_STORAGE_NAMES.clips,
      'featured',
      PORTFOLIO_LIST_STORAGE_NAMES.featured,
    ])
    const clips = await orphansOf('PortfolioClip', clipIds)
    for (const draft of clips) await softDelete(draft)
    // Sections are only counted for now: a swept section can't be restored from Trash, so this
    // logs what it would remove until the rule has been checked on devices with old portfolios.
    const sectionIds = await namedInStoredLists(['sections', PORTFOLIO_LIST_STORAGE_NAMES.sections])
    const sections = await orphansOf('PortfolioSection', sectionIds)
    if (sections.length > 0) {
      console.info(`Orphan sweep would remove ${sections.length} section draft(s); it only logs sections for now`, {
        seedLocalIds: sections.map((s) => s.seedLocalId),
      })
    }
    return clips.length
  }).catch((err) => {
    console.warn('Sweeping removed portfolio drafts failed', err)
    orphanSweep = null
    return 0
  })
  return orphanSweep
}
