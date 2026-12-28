import { useMemo, type FC } from 'react'
import { DEFAULT_PUBLIC_HOST, hostAddress, identityPath, publicationPath, type SeedRef } from '@permapress/imprint'
import { useHandles } from '~/components/Handles/useHandles'
import CopyButton from '~/components/Republish/CopyButton'
import { useFeature } from '~/helpers/features'
import { liveHandles } from '~/helpers/handles'
import { publicHostOrigin } from '~/helpers/publicHost'
import type { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'

/** A page the link-back check accepts: the wallet's identity, this title, or a handle to either. */
type LinkablePage = { key: string; label: string; url: string }

export type OwnedIdentityRows = Pick<ReturnType<typeof useOwnedIdentityRows>, 'rows' | 'owned'>

type Props = {
  identities: OwnedIdentityRows
  /** The Re-publish's publication as a sealed seed; absent while it isn't published. */
  publication?: SeedRef | null
  publicationName: string
}

const HOST = publicHostOrigin ?? `https://${DEFAULT_PUBLIC_HOST}`

/**
 * The pages the link-back check accepts (UX §1): the wallet's published identities, this
 * publication, and a handle that opens either. A page that isn't published isn't offered.
 */
function useLinkablePages({ identities, publication, publicationName }: Props): LinkablePage[] {
  const handlesOn = useFeature('handles')
  // Reads with the session there is: ensureSession here would prompt the wallet on an account switch.
  const { list } = useHandles({ enabled: handlesOn })

  return useMemo(() => {
    const published = identities.rows.filter((row) => row.seedUid)
    const uids = new Set<string>([...published.map((row) => row.seedUid!), ...(publication ? [publication.seedUid] : [])])
    const pages: LinkablePage[] = (list ? liveHandles(list) : [])
      .filter((h) => uids.has(h.seedUid))
      .map((h) => ({ key: `@${h.handle}`, label: '', url: `${HOST}/@${h.handle}` }))
    if (publication) {
      pages.push({ key: publication.seedUid, label: publicationName, url: `${HOST}${publicationPath(publication)}` })
    }
    for (const row of published) {
      const owned = identities.owned.find((o) => o.seedUid === row.seedUid)
      pages.push({
        key: row.seedUid!,
        label: owned?.name ?? '',
        url: `${HOST}${identityPath({ seedUid: row.seedUid!, data: row as unknown as Record<string, unknown> })}`,
      })
    }
    return pages
  }, [list, identities, publication, publicationName])
}

/** The Site step's list of pages to link to, each with its address to copy. */
const LinkablePages: FC<Props> = (props) => {
  const pages = useLinkablePages(props)
  return pages.length ? (
    <ul className="mt-4 list-none p-0">
      {pages.map((p) => (
        <li key={p.key} className="flex items-baseline gap-3 border-t border-line py-2 first:border-t-0">
          {p.label ? <span className="w-40 shrink-0 truncate">{p.label}</span> : null}
          {/* w-0: a long address must not widen the page on a phone. */}
          <span className="w-0 min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink-2">{hostAddress(p.url)}</span>
          <CopyButton text={p.url} label={hostAddress(p.url)} />
        </li>
      ))}
    </ul>
  ) : (
    <p className="mt-4 text-[12.5px] text-ink-3">
      Publish your identity or this publication first: a page that isn’t published can’t be linked to.
    </p>
  )
}

export default LinkablePages
