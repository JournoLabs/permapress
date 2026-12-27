import type { FC } from 'react'
import { hostAddress, type SeedRef } from '@permapress/imprint'
import LinkBack from '~/components/Republish/LinkBack'
import type { OwnedIdentityRows } from '~/components/Republish/LinkablePages'
import type { Migration } from '~/helpers/republishApi'
import { formatDayTime } from '~/helpers/republishView'

/** A subdomain or a path: a link on the rest of the domain doesn't count for it. */
function narrowScope(m: Migration): boolean {
  try {
    const u = new URL(m.scope)
    const labels = u.hostname.replace(/^www\./, '').split('.')
    return labels.length > 2 || u.pathname.replace(/\/$/, '') !== ''
  } catch {
    return false
  }
}

/**
 * UX §1: the link back comes first. The step names what to add and where, Check reads the site,
 * and a pass starts discovery on the server. The pass is ink, not blue: it isn't a record
 * anyone can check through Seed (principle 08).
 */
const SiteStep: FC<{
  m: Migration
  identities: OwnedIdentityRows
  publication?: SeedRef | null
  publicationName: string
  busy: boolean
  onCheck: () => void
}> = ({ m, identities, publication, publicationName, busy, onCheck }) => {
  const lb = m.linkBack

  if (lb.state === 'passed') {
    return (
      <div className="max-w-xl text-[13.5px] text-ink">
        <p className="m-0 font-mono text-[13px]">{m.site}</p>
        <p className="mt-4">
          Linked from {lb.verifiedByUrl ? hostAddress(lb.verifiedByUrl) : m.site}
          {lb.verifiedAt ? ` · checked ${formatDayTime(lb.verifiedAt)}` : ''}
        </p>
        <p className="mt-1 text-[12.5px] text-ink-3">Leave the link up: PermaPress checks it again when you publish.</p>
        {narrowScope(m) ? (
          <p className="mt-1 text-[12.5px] text-ink-3">This covers {m.site} only, not the rest of its domain.</p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="max-w-xl text-[13.5px] text-ink">
      <p className="m-0 font-mono text-[13px]">{m.site}</p>
      <LinkBack
        site={m.site}
        state={lb.state}
        checking={lb.state === 'checking'}
        pages={lb.pages}
        checkedAt={lb.checkedAt}
        error={lb.error}
        phrase={lb.phrase}
        phraseExpiresAt={lb.phraseExpiresAt}
        identities={identities}
        publication={publication}
        publicationName={publicationName}
        scopeFact={
          narrowScope(m)
            ? `The link has to be on ${m.site} itself. A link elsewhere on its domain doesn’t count for it.`
            : null
        }
        busy={busy}
        onCheck={onCheck}
      />
    </div>
  )
}

export default SiteStep
