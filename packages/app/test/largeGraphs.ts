/**
 * Draft graphs too large to publish in one transaction, for the large-publish tests. Every item is a
 * new draft, so each costs a new seed and version plus its attested bytes. Builders take only a
 * {@link DraftFactory}, so any client that can create drafts can build them.
 */
import type { Item } from '@seedprotocol/sdk'
import type { PublishHarness } from './publishHarness'

export type DraftFactory = Pick<PublishHarness, 'createDraft'>

/**
 * Seed's default limit on a Text property, which none of these models raises. Long text fields are
 * filled to it: their attested bytes are most of an item's gas.
 */
const TEXT_BYTES = 255

/** `bytes` of readable ASCII, distinct per `label`. */
export function filler(label: string, bytes: number = TEXT_BYTES): string {
  const unit = `${label} lorem ipsum dolor sit amet. `
  return unit.repeat(Math.ceil(bytes / unit.length)).slice(0, bytes)
}

/** A 1×1 PNG, for image properties: an image gives the publish something to upload. */
const PNG_1X1 = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
)
export const pngBlob = (): Blob => new Blob([PNG_1X1], { type: 'image/png' })

async function identities(f: DraftFactory, label: string, count: number): Promise<Item<any>[]> {
  const out: Item<any>[] = []
  for (let i = 0; i < count; i++) {
    out.push(
      await f.createDraft('Identity', {
        name: `${label} ${i}`,
        displayName: filler(`${label} ${i} display`),
        profile: filler(`${label} ${i} profile`),
      }),
    )
  }
  return out
}

/** A Portfolio of `sections` sections, each with `clipsPerSection` clips, each clip linking its own Post. */
export async function buildLargePortfolio(
  f: DraftFactory,
  { sections, clipsPerSection }: { sections: number; clipsPerSection: number },
): Promise<Item<any>> {
  const sectionIds: string[] = []
  for (let s = 0; s < sections; s++) {
    const clipIds: string[] = []
    for (let c = 0; c < clipsPerSection; c++) {
      const label = `Clip ${s}.${c}`
      const post = await f.createDraft('Post', { title: `Post for ${label}`, summary: filler(`Summary of ${label}`) })
      const clip = await f.createDraft('PortfolioClip', {
        title: label,
        kind: 'article',
        outlet: filler(`${label} outlet`),
        note: filler(`${label} note`),
        post: post.seedLocalId,
      })
      clipIds.push(clip.seedLocalId)
    }
    const section = await f.createDraft('PortfolioSection', { name: `Section ${s}`, order: String(s), clips: clipIds })
    sectionIds.push(section.seedLocalId)
  }
  return f.createDraft('Portfolio', { name: 'Large Portfolio', sections: sectionIds })
}

/**
 * A Post with `authors` draft authors and a draft Publication. The first author is also the
 * Publication's admin and the second its staff, so one draft appears in two lists of the graph.
 */
export async function buildLargePost(f: DraftFactory, { authors }: { authors: number }): Promise<Item<any>> {
  const people = await identities(f, 'Author', authors)
  const publication = await f.createDraft('Publication', {
    name: 'Large Post Publication',
    admins: [people[0]!.seedLocalId],
    staff: people.slice(0, 2).map((p) => p.seedLocalId),
  })
  return f.createDraft('Post', {
    title: 'Large Post',
    summary: filler('Summary'),
    html: `<p>${filler('Body of Large Post')}</p>`,
    authors: people.map((p) => p.seedLocalId),
    publication: publication.seedLocalId,
  })
}

/** A Publication with `admins` admins and `staff` staff, all drafts; the first admin is also staff. */
export async function buildLargePublication(
  f: DraftFactory,
  { admins, staff }: { admins: number; staff: number },
): Promise<Item<any>> {
  const adminItems = await identities(f, 'Admin', admins)
  const staffItems = await identities(f, 'Staff', staff)
  return f.createDraft('Publication', {
    name: 'Large Publication',
    description: filler('Description'),
    admins: adminItems.map((p) => p.seedLocalId),
    staff: [adminItems[0]!, ...staffItems].map((p) => p.seedLocalId),
  })
}

/**
 * One Identity with every long Text property at Seed's limit and an avatar, so its publish uploads
 * before it attests. Seed's 255-character Text limit keeps any one Identity far under 16,000,000 gas,
 * so the test that uses it runs on a chain whose block gas limit it is over.
 */
export async function buildOversizedIdentity(f: DraftFactory): Promise<Item<any>> {
  return f.createDraft('Identity', {
    name: filler('Oversized name'),
    displayName: filler('Oversized display'),
    profile: filler('Oversized profile'),
    avatarImage: pngBlob(),
  })
}
