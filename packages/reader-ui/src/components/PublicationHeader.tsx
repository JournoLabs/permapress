import type { FC, ReactNode } from 'react'
import {
  identityName,
  identityPath,
  identityAvatarUrl,
  mediaUrl,
  publicationCoverUrl,
  publicationName,
  seedAccent,
  stringField,
  type SeedRef,
} from '@permapress/imprint'
import { HeadBand, HeadMarkRow } from './HeadBand'
import Mark from './Mark'

export type PublicationHeaderProps = {
  publication: SeedRef
  /** Omitted while the list is still arriving: the head never prints a count it hasn't read. */
  postCount?: number
  /** Omitted before the first Publish: there is no address yet (0115, 0179). */
  address?: string
  /** `linked: false` when the site has no page for them: named without a link (0357). */
  people?: (SeedRef & { linked?: boolean })[]
  /**
   * A preview of words that are not published (0188). The head prints the same either way since the
   * seal left it (0280); the prop stays so every head takes it. The authoring app also passes
   * `cover` and `mark`, because its images are local files until Publish. Each is a bare `<img>`;
   * the header sizes and crops it.
   */
  specimen?: boolean
  cover?: ReactNode
  mark?: ReactNode
  /**
   * Manage only (0214); `apps/reader` never passes these. `bandTools` sits inside the band and places
   * itself; `markTool` sits over the mark, which is `relative`; `actions` sits at the right of the
   * mark row.
   */
  bandTools?: ReactNode
  markTool?: ReactNode
  actions?: ReactNode
}

const PublicationHeader: FC<PublicationHeaderProps> = ({
  publication,
  postCount,
  address,
  people = [],
  cover: coverNode,
  mark: markNode,
  bandTools,
  markTool,
  actions,
}) => {
  const name = publicationName(publication.data)
  const description = stringField(publication.data, 'description')
  const accent = seedAccent('publication', publication)
  const cover = publicationCoverUrl(publication.data)
  const logo = mediaUrl(publication.data.logo)
  const countLabel = postCount === 1 ? 'post' : 'posts'

  return (
    <section className="relative">
      <HeadBand
        kind="publication"
        seed={publication}
        accent={accent}
        coverUrl={cover}
        coverNode={coverNode}
        bandTools={bandTools}
      />
      <div className="mx-auto max-w-[720px] px-5 pb-[26px] sm:px-8">
        <HeadMarkRow
          kind="pub"
          size={56}
          label={name}
          accent={accent}
          imageUrl={logo}
          node={markNode}
          markTool={markTool}
          actions={actions}
        />
        <h1 className="mt-4 flex flex-wrap items-center gap-2 text-[27px] font-extrabold leading-none tracking-[-0.03em] text-ink">
          {name}
        </h1>
        {description ? (
          <p className="mt-[9px] max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-2">
            {description}
          </p>
        ) : null}
        <div className="mt-[14px] flex flex-wrap items-center gap-x-[7px] gap-y-2 text-[12.5px] text-[color:var(--ink-3)]">
          {address ? (
            <>
              <span className="font-mono text-[11.5px] tracking-[-0.01em]">{address}</span>
              {postCount != null || people.length > 0 ? (
                <span aria-hidden="true" className="text-[color:var(--ink-3)]">
                  ·
                </span>
              ) : null}
            </>
          ) : null}
          {postCount != null ? (
            <span>
              <b className="font-bold tabular-nums text-ink">{postCount}</b> {countLabel}
            </span>
          ) : null}
          {people.length > 0 ? (
            <>
              {postCount != null ? <span aria-hidden="true">·</span> : null}
              <span className="flex items-center">
                {people.map((person, i) => {
                  const Face = person.linked === false ? 'span' : 'a'
                  return (
                    <Face
                      key={person.seedUid}
                      href={person.linked === false ? undefined : identityPath(person)}
                      title={identityName(person.data)}
                      className={`relative inline-flex no-underline ${i === 0 ? '' : '-ml-[5px]'}`}
                    >
                      <Mark
                        kind="identity"
                        name={identityName(person.data)}
                        accent={seedAccent('identity', person)}
                        imageUrl={identityAvatarUrl(person.data)}
                        size={20}
                        className="shadow-[0_0_0_2px_var(--paper)]"
                      />
                    </Face>
                  )
                })}
              </span>
              <span className="hidden min-w-0 sm:inline">
                {people.map((person, i) => (
                  <span key={person.seedUid}>
                    {i > 0 ? ', ' : null}
                    {person.linked === false ? (
                      <span>{identityName(person.data)}</span>
                    ) : (
                      <a
                        href={identityPath(person)}
                        className="text-[color:var(--ink-3)] no-underline hover:text-ink hover:underline"
                      >
                        {identityName(person.data)}
                      </a>
                    )}
                  </span>
                ))}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export default PublicationHeader
