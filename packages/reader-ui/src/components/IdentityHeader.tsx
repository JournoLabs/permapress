import type { FC, ReactNode } from 'react'
import {
  easAttestationUrl,
  formatSealDateShort,
  identityBio,
  identityName,
  identityAvatarUrl,
  identityCoverUrl,
  publicationName,
  publicationPath,
  seedAccent,
  shortenHex,
  type SeedRef,
} from '@permapress/imprint'
import { HeadBand, HeadMarkRow } from './HeadBand'

export type IdentityHeaderSeed = SeedRef & {
  timeCreated?: number
  versionUid?: string
}

export type IdentityHeaderProps = {
  identity: IdentityHeaderSeed
  /** Omitted while the list is still arriving: the head never prints a count it hasn't read. */
  postCount?: number
  publications?: SeedRef[]
  /** The title keeping this stand-in (0246). It has nothing true to put in a bio, portrait or banner. */
  keptBy?: SeedRef | null
  /** Not published (0188): no attested date, no attestation link. */
  specimen?: boolean
  /** The authoring app's local images, which have no public URL until Publish. Bare `<img>`s. */
  cover?: ReactNode
  avatar?: ReactNode
  /**
   * Manage only (0214); `apps/reader` never passes these. `bandTools` sits inside the band and places
   * itself; `markTool` sits over the portrait, which is `relative`; `actions` sits at the right of
   * the portrait row.
   */
  bandTools?: ReactNode
  markTool?: ReactNode
  actions?: ReactNode
}

const IdentityHeader: FC<IdentityHeaderProps> = ({
  identity,
  postCount,
  publications = [],
  keptBy,
  specimen = false,
  cover: coverNode,
  avatar: avatarNode,
  bandTools,
  markTool,
  actions,
}) => {
  const name = identityName(identity.data)
  const bio = keptBy ? '' : identityBio(identity.data)
  const cover = keptBy ? null : identityCoverUrl(identity.data)
  const avatar = keptBy ? null : identityAvatarUrl(identity.data)
  const countLabel = postCount === 1 ? 'post' : 'posts'
  // The uid's colour or a sealed family; never the name (0216).
  const accent = seedAccent('identity', identity)
  const shownPubs = publications.slice(0, 3)
  const moreCount = publications.length - shownPubs.length
  const attestedAt =
    !specimen && identity.timeCreated ? formatSealDateShort(identity.timeCreated) : ''
  const attestation = specimen ? '' : identity.versionUid || identity.seedUid
  const attestationUrl = attestation ? easAttestationUrl(attestation) : null

  return (
    <section className="relative">
      <HeadBand
        kind="identity"
        seed={identity}
        accent={accent}
        coverUrl={cover}
        coverNode={coverNode}
        bandTools={bandTools}
      />
      <div className="mx-auto max-w-[720px] px-5 pb-[22px] sm:px-8">
        <HeadMarkRow
          kind="identity"
          size={96}
          label={name}
          accent={accent}
          imageUrl={avatar}
          node={avatarNode}
          markTool={markTool}
          actions={actions}
        />
        <h1 className="mt-3.5 flex flex-wrap items-center gap-2 text-[27px] font-extrabold leading-none tracking-[-0.03em] text-ink">
          {name}
        </h1>
        {keptBy ? (
          <p className="mt-[9px] text-[14.5px] text-ink-2">
            kept by {publicationName(keptBy.data)}, not claimed yet.
          </p>
        ) : null}
        {bio ? (
          <p className="mt-[9px] max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-2">{bio}</p>
        ) : null}
        <div className="mt-[14px] flex flex-wrap items-center gap-x-[7px] gap-y-2 text-[12.5px] text-[color:var(--ink-3)]">
          {postCount != null ? (
            <span>
              <b className="font-bold tabular-nums text-ink">{postCount}</b> {countLabel}
            </span>
          ) : null}
          {shownPubs.length > 0 ? (
            <>
              {postCount != null ? <span aria-hidden="true">·</span> : null}
              <span>
                {shownPubs.map((publication, i) => {
                  const title = publicationName(publication.data)
                  const pubAccent = seedAccent('publication', publication)
                  return (
                    <span key={publication.seedUid}>
                      {i > 0 ? ', ' : null}
                      <a
                        href={publicationPath(publication)}
                        className="font-semibold no-underline hover:underline"
                        style={{ color: pubAccent }}
                      >
                        {title}
                      </a>
                    </span>
                  )
                })}
                {moreCount > 0 ? <span>{`, and ${moreCount} more`}</span> : null}
              </span>
            </>
          ) : null}
          {attestedAt ? (
            <>
              <span aria-hidden="true">·</span>
              <span>attested {attestedAt}</span>
            </>
          ) : null}
          {attestation && attestationUrl ? (
            <a
              href={attestationUrl}
              title="View attestation on EAS"
              className="font-mono text-[11.5px] tracking-[-0.01em] text-[color:var(--ink-3)] no-underline hover:text-ink hover:underline"
              rel="noreferrer"
              target="_blank"
            >
              {shortenHex(attestation, 6, 4)}
            </a>
          ) : attestation ? (
            <span className="font-mono text-[11.5px] tracking-[-0.01em] text-[color:var(--ink-3)]">
              {shortenHex(attestation, 6, 4)}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export default IdentityHeader
