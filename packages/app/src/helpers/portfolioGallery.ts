/**
 * What happens to a Gallery section after the view is chosen (0340): once an item in it is known to
 * have no image, the section shows as List and the author is told. The rule is imprint's
 * `portfolioGalleryOk`; these are the ways an item with no image arrives or loses its image.
 */
import { BaseDb, metadata } from '@seedprotocol/sdk'
import { inArray } from 'drizzle-orm'
import { portfolioGalleryOk, portfolioView } from '@permapress/imprint'
import { sectionLabel } from '~/components/Portfolio/portfolioSectionLabel'
import {
  PORTFOLIO_LIST_STORAGE_NAMES,
  entryNamesItem,
  readRelationList,
  type ListItem,
  type PortfolioListName,
} from '~/helpers/portfolioLists'
import { findItem, itemValue, relationListField, setItemValue } from '~/helpers/portfolioStore'
import { relationIds } from '~/helpers/relationIds'
import { attempt, noticeToast, outcomeToast } from '~/helpers/toast'

export const GALLERY_NEEDS = 'Gallery needs an image on every item.'

/** Whether a loaded clip has an image, as it is now. */
export function clipHasImage(clip: ListItem): boolean {
  const value = itemValue(clip, 'image')
  return value != null && String(value).trim() !== ''
}

function isGallery(section: ListItem): boolean {
  return portfolioView(itemValue(section, 'layout')) === 'gallery'
}

/** Resolves true when it switched, false when the section wasn't a Gallery, undefined when it failed and said so. */
async function showAsList(section: ListItem): Promise<boolean | undefined> {
  if (!isGallery(section)) return false
  return attempt(
    'Show as List',
    `Couldn’t show ${sectionLabel(section)} as List. It is still a Gallery, with an item that has no image.`,
    async () => {
      await setItemValue(section, 'layout', 'list')
      return true
    },
  )
}

const showsAsList = (section: ListItem) => `${sectionLabel(section)} now shows as List. ${GALLERY_NEEDS}`

/**
 * Shows a Gallery section as List when one of these clips, which it just gained, has no image. A
 * clip that doesn't load is unknown, not image-less, so it switches nothing. Says nothing itself:
 * the caller's toast does. Resolves as `showAsList`.
 */
export async function listIfNoImage(section: ListItem, clipIds: readonly string[]): Promise<boolean | undefined> {
  if (!isGallery(section)) return false
  const clips = (await Promise.all(clipIds.map((id) => findItem('PortfolioClip', id)))).filter((c) => !!c)
  if (!clips.length || portfolioGalleryOk(clips.map((clip) => ({ hasImage: clipHasImage(clip) })))) return false
  return showAsList(section)
}

/** `listIfNoImage` for an act with no toast of its own. */
export async function listIfNoImageAndSay(section: ListItem, clipIds: readonly string[]): Promise<void> {
  if (await listIfNoImage(section, clipIds)) outcomeToast(showsAsList(section))
}

/** After *Remove* in the Image field, or *No image* in Change image, on a clip in this section. */
export async function clipImageRemoved(section: ListItem): Promise<void> {
  if (await showAsList(section)) outcomeToast(showsAsList(section))
}

/** The loaded items whose list names this one now. Stored rows find them; old versions' rows don't count. */
async function listedBy(modelName: string, listName: PortfolioListName, item: ListItem): Promise<ListItem[]> {
  const db = BaseDb.getAppDb()
  if (!db) return []
  const rows = await db
    .select({ value: metadata.propertyValue, seedLocalId: metadata.seedLocalId, seedUid: metadata.seedUid })
    .from(metadata)
    .where(inArray(metadata.propertyName, [listName, PORTFOLIO_LIST_STORAGE_NAMES[listName]]))
  const ids = new Set<string>(
    rows
      .filter((row) => relationIds(row.value).some((id) => entryNamesItem(id, item)))
      .flatMap((row) => (row.seedLocalId || row.seedUid || []) as string | string[]),
  )
  const owners = await Promise.all([...ids].map((id) => findItem(modelName, id)))
  return owners.filter(
    (owner) =>
      !!owner && readRelationList(relationListField(owner, listName)).some((id) => entryNamesItem(id, item)),
  ) as ListItem[]
}

/**
 * Add work has finished reading a clip, whether or not it got an image: checks the section the clip
 * is in now, which may not be the one it was added to. A read can end long after the act, on
 * another page, so the toast waits for an open Undo.
 */
export async function clipSettled(clipId: string): Promise<void> {
  const clip = await findItem('PortfolioClip', clipId)
  if (!clip || clipHasImage(clip)) return
  for (const section of await listedBy('PortfolioSection', 'clips', clip)) {
    if (!isGallery(section)) continue
    // A removed section keeps its list until it is published or deleted, but no page shows it.
    if (!(await listedBy('Portfolio', 'sections', section)).length) continue
    if (await showAsList(section)) noticeToast(showsAsList(section))
  }
}
