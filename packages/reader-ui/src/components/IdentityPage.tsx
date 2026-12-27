import type { FC, ReactNode } from 'react'
import type { SeedRef } from '@permapress/imprint'
import HostFooter from './HostFooter'
import HostMasthead from './HostMasthead'
import IdentityHeader, { type IdentityHeaderSeed } from './IdentityHeader'
import IndexArchive from './IndexArchive'
import ReaderCard, { type ReaderCardPost } from './ReaderCard'

export type IdentityPageCard = { post: ReaderCardPost; publication: SeedRef | null; href: string }

export type IdentityPageProps = {
  identity: IdentityHeaderSeed
  /** Each post's home title, once (`publicationsFromPosts`). */
  publications?: SeedRef[]
  /** See `IdentityHeader`. */
  keptBy?: SeedRef | null
  /** Null while the list is still arriving (0164). */
  cards: IdentityPageCard[] | null
  /** Preview of unpublished words (0188); see `IdentityHeader`. */
  specimen?: boolean
  cover?: ReactNode
  avatar?: ReactNode
}

/**
 * The identity index (0062): the wordmark's masthead, the person's head, the posts this name has
 * signed, the host footer. `apps/reader` serves it; Preview typesets the same component (0188).
 */
const IdentityPage: FC<IdentityPageProps> = ({
  identity,
  publications,
  keptBy,
  cards,
  specimen,
  cover,
  avatar,
}) => (
  <>
    <HostMasthead />
    <IdentityHeader
      identity={identity}
      postCount={cards?.length}
      publications={publications}
      keptBy={keptBy}
      specimen={specimen}
      cover={cover}
      avatar={avatar}
    />
    <IndexArchive empty="When this name publishes a post, it will collect here.">
      {cards?.map(({ post, publication, href }) => (
        <ReaderCard key={post.seedUid} post={post} publication={publication} href={href} />
      )) ?? null}
    </IndexArchive>
    <HostFooter />
  </>
)

export default IdentityPage
