/**
 * A Post's `html` is its archive document (0174): the head the record carries, then the
 * body in `e-content`. The editor edits only the body; these keep the head current.
 */
import { Item, SEED_PROPERTY_REF_PREFIX, getCorrectId } from '@seedprotocol/sdk'
import {
  archiveBody,
  archiveFeatureSrc,
  arweaveTxFromMedia,
  assembleArchive,
  type ArchiveHead,
} from '@permapress/imprint'
import { isFilePropertyValueResolved } from '~/helpers/filePropertyValue'
import { relationIds } from '~/helpers/relationIds'

type PostFields = {
  title?: unknown
  summary?: unknown
  authors?: unknown
  datePublished?: unknown
  featureImage?: unknown
}

type HtmlProperty = { value: unknown; save: () => Promise<void> }

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** What the SDK resolves at Publish to the Arweave URL of the Post's feature image (0292). */
export const FEATURE_IMAGE_REF = `${SEED_PROPERTY_REF_PREFIX}featureImage`

/** A placeholder naming an empty property fails the Publish, so only print one for a value. */
const hasFile = (value: unknown): boolean =>
  typeof value === 'string' ? value.trim() !== '' : value != null && typeof value === 'object'

/**
 * The feature block's `src` (0292). While the image is the one already published, the
 * Arweave URL the last Publish wrote into the archive stays, so an unchanged image does not
 * make the html read as changed. Otherwise the placeholder, which the SDK turns into this
 * Publish's upload (or the image's published transaction). A publisher's URL is never kept:
 * the record does not depend on a file it doesn't own (principle 25).
 */
function featureSrc(post: PostFields, currentHtml: string, imageEdited: boolean): string | undefined {
  if (!hasFile(post.featureImage)) return undefined
  const current = currentHtml ? archiveFeatureSrc(currentHtml) : undefined
  if (current && !imageEdited && arweaveTxFromMedia(current)) return current
  return FEATURE_IMAGE_REF
}

/** Each author Identity's display name, in the Post's order. Authors without one are left out. */
async function authorNames(authors: unknown): Promise<string[]> {
  const names: string[] = []
  for (const id of relationIds(authors)) {
    const { localId, uid } = getCorrectId(id)
    const identity = await Item.find({ modelName: 'Identity', seedLocalId: localId, seedUid: uid })
    const name = text((identity as { displayName?: unknown } | null | undefined)?.displayName)
    if (name) names.push(name)
  }
  return names
}

/**
 * The head blocks for a Post's own fields: headline, dek, byline and, when the Post has a
 * feature image, feature (0292). `currentHtml` is the archive as it stands; `imageEdited`
 * says the feature image changed since it was published. The editor passes false and lets
 * Publish decide.
 */
export async function postArchiveHead(
  post: PostFields,
  currentHtml = '',
  imageEdited = false,
): Promise<ArchiveHead> {
  const head: ArchiveHead = {}
  const title = text(post.title)
  if (title) head.title = title
  const summary = text(post.summary)
  if (summary) head.summary = summary
  const authors = await authorNames(post.authors)
  if (authors.length) head.authors = authors
  const datePublished = text(post.datePublished)
  if (datePublished) head.datePublished = datePublished
  const feature = featureSrc(post, currentHtml, imageEdited)
  if (feature) head.featureImage = feature
  return head
}

/**
 * The `html` an editor save writes: the head for the Post's fields around `body`. If the head
 * can't be built (an author lookup failing), the title alone heads it, so the body is still
 * saved; assemblePostArchive writes the full head again before Publish.
 */
export async function postArchiveForSave(post: PostFields, body: string, currentHtml = ''): Promise<string> {
  let head: ArchiveHead
  try {
    head = await postArchiveHead(post, currentHtml)
  } catch (err) {
    console.warn('Archive head not built; saving the body under the title alone', err)
    const title = text(post.title)
    head = title ? { title } : {}
  }
  return assembleArchive(head, body)
}

/**
 * Write the Post's `html` again from its current fields and body, so the sealed head never
 * trails an edited title, summary, byline or feature image (0174 §5, 0292). Runs before every
 * Publish. Leaves an unresolved html alone: its value is a storage id, not the document.
 */
export async function assemblePostArchive(
  post: PostFields & {
    allProperties?: unknown
    getEditedProperties?: () => Promise<{ propertyName?: string }[]>
  },
): Promise<void> {
  const property = (post.allProperties as Record<string, HtmlProperty | undefined> | undefined)?.html
  const current = property?.value
  if (!property || typeof current !== 'string' || !isFilePropertyValueResolved('html', current)) return
  const edited = (await post.getEditedProperties?.()) ?? []
  const imageEdited = edited.some((row) => row.propertyName === 'featureImage')
  const head = await postArchiveHead(post, current, imageEdited)
  const next = assembleArchive(head, archiveBody(current, head))
  if (next === current) return
  property.value = next
  await property.save()
}
