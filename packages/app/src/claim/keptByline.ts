import {
  formatShortDateMs,
  homePublication,
  identityName,
  postPath,
  postPublishedTimeMs,
  postTitle,
  publicationName,
  relationUid,
  resolveAccent,
  standInKeeper,
} from '@permapress/imprint'
import { hostGetSeed, hostPostsNaming } from '~/helpers/hostListings'

export type KeptPost = { uid: string; title: string; date: string; path: string }
/** A stand-in as the person it was made for reads it (0246). */
export type KeptByline = { name: string; accent: string; publicationName: string; posts: KeptPost[] }

/**
 * The byline, the publication keeping it and every post that names it, as the host reads them. It
 * rejects when they can't all be read, so a short list never passes for a whole one. Null when the
 * record isn't on the host, or when no publication really keeps it: anyone can point `keptFor` at
 * someone else's publication, and this page would then ask in that publication's name.
 */
export async function readKeptByline(
  standInUid: string,
  { posts: withPosts = true }: { posts?: boolean } = {},
): Promise<KeptByline | null> {
  const uid = standInUid.toLowerCase()
  const [standIn, posts] = await Promise.all([
    hostGetSeed(uid, { hydrateStorage: false }),
    withPosts ? hostPostsNaming(uid) : [],
  ])
  const pubUid = standIn && relationUid(standIn.data.keptFor)
  const publication = pubUid ? await hostGetSeed(pubUid, { hydrateStorage: false }) : null
  if (!standIn || !publication) return null
  const pubs = new Map([[publication.seedUid.toLowerCase(), publication]])
  if (!standInKeeper(standIn, pubs)) return null
  return {
    name: identityName(standIn.data),
    accent: resolveAccent('identity', { seedUid: uid, accent: standIn.data.accent }),
    publicationName: publicationName(publication.data),
    posts: posts.map((post) => ({
      uid: post.seedUid,
      title: postTitle(post.data),
      date: formatShortDateMs(postPublishedTimeMs(post.data, post.timeCreated)),
      path: postPath(post, homePublication(post, pubs)),
    })),
  }
}
