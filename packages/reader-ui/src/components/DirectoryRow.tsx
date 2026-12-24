import type { FC } from 'react'
import {
  formatSealDate,
  identityBio,
  identityName,
  identityAvatarUrl,
  mediaUrl,
  publicationName,
  seedAccent,
  stringField,
  type SeedRef,
} from '@permapress/imprint'
import Mark from './Mark'

export type DirectoryRowSeed = SeedRef & { timeCreated?: number }

export type DirectoryRowProps = {
  kind: 'publication' | 'identity'
  seed: DirectoryRowSeed
  href: string
  latestChildSeal: number
  meta?: string
}

const DirectoryRow: FC<DirectoryRowProps> = ({
  kind,
  seed,
  href,
  latestChildSeal,
  meta,
}) => {
  const name =
    kind === 'publication' ? publicationName(seed.data) : identityName(seed.data)
  const accent = seedAccent(kind, seed)
  const imageUrl =
    kind === 'publication'
      ? mediaUrl(seed.data.logo)
      : identityAvatarUrl(seed.data)
  // The path, not the sealed slug, which is a 404 without its uid suffix (0083).
  const address = kind === 'publication' ? href.replace(/^\//, '') : ''
  const description =
    kind === 'publication'
      ? stringField(seed.data, 'description')
      : identityBio(seed.data)
  const fact = latestChildSeal ? formatSealDate(latestChildSeal) : ''

  return (
    <a
      href={href}
      className="group flex w-full items-center gap-[13px] border-b border-rule px-5 py-[11px] text-left text-ink no-underline transition-colors last:border-b-0 hover:bg-wash sm:px-8"
    >
      <Mark
        kind={kind === 'identity' ? 'identity' : 'pub'}
        title={name}
        name={name}
        accent={accent}
        imageUrl={imageUrl}
        size={40}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[length:var(--text-chrome)] font-bold leading-none tracking-[-0.008em]">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="truncate">{name}</span>
          </span>
        </div>
        <div className="mt-[3px] flex flex-wrap items-center gap-[7px] text-[12.5px] text-ink-3">
          {address ? (
            <span className="truncate font-mono">{address}</span>
          ) : meta ? (
            <span className="truncate">{meta}</span>
          ) : null}
          {description ? (
            <>
              {(address || meta) && <span aria-hidden="true">·</span>}
              <span className="line-clamp-1 max-w-[36ch]">{description}</span>
            </>
          ) : null}
        </div>
      </div>
      {fact ? <time className="ml-auto shrink-0 text-[12.5px] text-ink-3">{fact}</time> : null}
    </a>
  )
}

export default DirectoryRow
