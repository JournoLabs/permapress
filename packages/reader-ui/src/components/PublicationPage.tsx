import type { FC, ReactNode } from 'react'
import type { SeedRef } from '@permapress/imprint'
import HostFooter from './HostFooter'
import HostMasthead from './HostMasthead'
import IndexArchive from './IndexArchive'
import PublicationHeader from './PublicationHeader'
import ReaderCard, { type ReaderCardPost } from './ReaderCard'

export type PublicationPageCard = { post: ReaderCardPost; href: string }

export type PublicationPageProps = {
  publication: SeedRef
  /** Omitted before the first Publish (0115, 0179). */
  address?: string
  people?: SeedRef[]
  /** Null while the list is still arriving (0164). */
  cards: PublicationPageCard[] | null
  /** Preview of unpublished words (0188); see `PublicationHeader`. */
  specimen?: boolean
  cover?: ReactNode
  mark?: ReactNode
}

/**
 * The publication index (0054): the wordmark's masthead, the title's head, its posts, the host
 * footer. `apps/reader` serves it; the authoring app's Preview typesets the same component (0188).
 */
const PublicationPage: FC<PublicationPageProps> = ({
  publication,
  address,
  people,
  cards,
  specimen,
  cover,
  mark,
}) => (
  <>
    <HostMasthead />
    <PublicationHeader
      publication={publication}
      postCount={cards?.length}
      address={address}
      people={people}
      specimen={specimen}
      cover={cover}
      mark={mark}
    />
    <IndexArchive empty="This publication has a permanent record. Nothing has been published to it yet.">
      {cards?.map(({ post, href }) => (
        <ReaderCard
          key={post.seedUid}
          post={post}
          publication={publication}
          href={href}
          omitPublicationKicker
        />
      )) ?? null}
    </IndexArchive>
    <HostFooter />
  </>
)

export default PublicationPage
