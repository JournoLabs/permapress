import type { FC } from 'react'
import { hostAddress, type SeedRef } from '@permapress/imprint'
import LinkBack from '~/components/Republish/LinkBack'
import type { OwnedIdentityRows } from '~/components/Republish/LinkablePages'
import { underlineActionClass } from '~/components/ui/button'
import { formatDayTime } from '~/helpers/republishView'
import type { useFeedLink } from '~/hooks/useFeedLink'
import { supportErrorSentence } from '~/support/supportCopy'

type Props = {
  feedLink: Pick<ReturnType<typeof useFeedLink>, 'link' | 'error' | 'checking' | 'check' | 'reload'>
  identities: OwnedIdentityRows
  /** The publication as a published seed; null while it isn't published. */
  publication: SeedRef | null
  publicationName: string
  busy: boolean
}

/**
 * Under a feed's address: whether its site links back to the author's PermaPress page, and how to
 * link it (0345). The pass is ink, not blue: nobody can check it through Seed (principle 08).
 */
const FeedLink: FC<Props> = ({ feedLink, identities, publication, publicationName, busy }) => {
  const { link, error, checking, check, reload } = feedLink
  const failure = error ? (
    <p className="mt-3 text-[12.5px] text-ink-2" role="alert">
      {supportErrorSentence(error) ?? error}{' '}
      <button type="button" className={underlineActionClass} disabled={busy || checking} onClick={() => void reload()}>
        Read the link again
      </button>
    </p>
  ) : null

  if (!publication) {
    return (
      <p className="mt-3 max-w-xl text-[12.5px] text-ink-3">
        This feed’s site has to link to your PermaPress page before you turn it on. Choose a publication and save to see
        which pages count.
      </p>
    )
  }
  if (!link) return failure
  if (link.passed) {
    return (
      <div className="mt-3 max-w-xl text-[12.5px] text-ink-3">
        <p className="m-0 font-semibold text-ink">Linked · {link.site}</p>
        <p className="mt-1">
          Found on {link.foundOn ? hostAddress(link.foundOn) : link.site}
          {link.passedAt ? `, ${formatDayTime(link.passedAt)}` : ''}. Leave the link up: PermaPress checks it again as new
          items publish.
        </p>
        {link.state === 'failed' && link.error ? <p className="mt-1 text-ink-2">The last check didn’t finish: {link.error}</p> : null}
        {failure}
      </div>
    )
  }
  return (
    <div className="mb-6 max-w-xl text-[13.5px] text-ink">
      <LinkBack
        site={link.site}
        state={link.state}
        checking={checking}
        pages={link.pages}
        checkedAt={link.checkedAt}
        error={link.error}
        phrase={link.phrase}
        phraseExpiresAt={link.phraseExpiresAt}
        identities={identities}
        publication={publication}
        publicationName={publicationName}
        recentPosts={!link.namesMany}
        ownPage={link.ownPage}
        busy={busy}
        onCheck={() => void check()}
      />
      {failure}
    </div>
  )
}

export default FeedLink
