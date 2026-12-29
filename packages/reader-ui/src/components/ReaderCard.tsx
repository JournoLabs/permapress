import type { FC } from 'react'
import {
  mediaUrl,
  postHeadFields,
  publicationName,
  publicationPath,
  seedAccent,
  type SeedRef,
} from '@permapress/imprint'
import Mark from './Mark'

export type ReaderCardPost = SeedRef & { timeCreated: number }

export type ReaderCardProps = {
  post: ReaderCardPost
  href: string
  publication?: SeedRef | null
  omitPublicationKicker?: boolean
}

const ReaderCard: FC<ReaderCardProps> = ({
  post,
  href,
  publication = null,
  omitPublicationKicker = false,
}) => {
  const { title, summary, feature, publishedMs, publishedDate: date, read } = postHeadFields(post)
  const pubName = publication ? publicationName(publication.data) : ''
  const pubHref = publication ? publicationPath(publication) : ''
  const pubLogo = publication ? mediaUrl(publication.data.logo) : null
  const accent = publication ? seedAccent('publication', publication) : undefined
  const showPub = !omitPublicationKicker && Boolean(pubName)
  const publishedIso = new Date(publishedMs).toISOString()

  return (
    <article className="border-b border-[color:var(--rule)] py-[18px] last:border-b-0">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-[7px] gap-y-1 text-[12.5px] leading-none text-[color:var(--ink-3)]">
        {showPub ? (
          <a
            href={pubHref}
            className="inline-flex items-center gap-1.5 font-semibold leading-none no-underline hover:underline"
            style={accent ? { color: accent } : undefined}
          >
            <Mark
              kind="pub"
              title={pubName}
              accent={accent}
              imageUrl={pubLogo}
              size={14}
              className="imprint-on-name"
            />
            <span>{pubName}</span>
          </a>
        ) : null}
        {showPub ? <span aria-hidden="true">·</span> : null}
        <time dateTime={publishedIso}>{date}</time>
        {read ? <span aria-hidden="true">·</span> : null}
        {read ? <span>{read}</span> : null}
      </div>
      <a href={href} className="group block text-ink no-underline">
        <h2 className="mb-1.5 text-[17px] font-bold leading-[1.3] tracking-[-0.015em] group-hover:underline">
          {title}
        </h2>
        {summary ? <p className="text-[14.5px] leading-relaxed text-ink-2">{summary}</p> : null}
        {feature ? (
          <img
            src={feature}
            alt=""
            className="mt-3 aspect-video w-full rounded-2xl object-cover"
            loading="lazy"
          />
        ) : null}
      </a>
    </article>
  )
}

export default ReaderCard
