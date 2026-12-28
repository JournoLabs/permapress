import { useState, type FC } from 'react'
import { hostAddress, type SeedRef } from '@permapress/imprint'
import CopyButton from '~/components/Republish/CopyButton'
import LinkablePages, { type OwnedIdentityRows } from '~/components/Republish/LinkablePages'
import { Button, underlineActionClass } from '~/components/ui/button'
import type { LinkBackState } from '~/helpers/republishApi'
import { formatDay, formatTime } from '~/helpers/republishView'

const joinOr = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`

type Props = {
  site: string
  state: LinkBackState
  checking: boolean
  /** The pages the last check read. */
  pages: string[]
  checkedAt: string | null
  error: string | null
  phrase: string | null
  phraseExpiresAt: string | null
  identities: OwnedIdentityRows
  publication?: SeedRef | null
  publicationName: string
  /** Under the list of pages: the part of the site the link has to be on. */
  scopeFact?: string | null
  /** False when posts name several authors: a link or phrase in one post says nothing of the rest (0345). */
  recentPosts?: boolean
  /** The author's own page, for a feed of one author's posts (0345). */
  ownPage?: string | null
  busy: boolean
  onCheck: () => void
}

/**
 * A site that doesn't link back yet (0325): the pages to link to, where the link goes, **Check**,
 * what the last check found, and the phrase for a site that can't take a link. The Re-publish's
 * Site step and a feed's address both draw it.
 */
const LinkBack: FC<Props> = ({
  site,
  state,
  checking,
  pages,
  checkedAt,
  error,
  phrase,
  phraseExpiresAt,
  identities,
  publication,
  publicationName,
  scopeFact,
  recentPosts = true,
  ownPage,
  busy,
  onCheck,
}) => {
  const [phraseOpen, setPhraseOpen] = useState(false)
  // A site is read at both /about and /about/, which print as one address.
  const checkedPages = pages.length ? [...new Set(pages.map(hostAddress))] : [site]
  const own = ownPage ? hostAddress(ownPage) : null

  return (
    <>
      <h3 className="mt-5 text-[15px] font-bold tracking-tight">Link {site} to your PermaPress page</h3>
      <p className="mt-2 text-ink-2">
        Add a link to one of these on your site’s home page or About page
        {own ? `, on ${own}` : ''}
        {recentPosts ? ', or in a recent post' : ''}, then check. Anyone reading your site can follow it, which is how
        PermaPress knows the site is yours.
      </p>
      {recentPosts ? null : (
        <p className="mt-2 text-[12.5px] text-ink-3">
          This feed names more than one author, so a link in a post doesn’t count for it.
        </p>
      )}
      <LinkablePages identities={identities} publication={publication} publicationName={publicationName} />
      {scopeFact ? <p className="mt-3 text-[12.5px] text-ink-3">{scopeFact}</p> : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="border-ink" disabled={busy || checking} onClick={onCheck}>
          Check
        </Button>
        <span className="text-[12.5px] text-ink-3" aria-live="polite">
          {checking
            ? recentPosts
              ? `Looking at ${site}, its About page and its recent posts…`
              : `Looking at ${site} and its About page…`
            : null}
        </span>
      </div>

      {state === 'not_found' ? (
        <div className="mt-3 text-[12.5px]" role="status">
          <p className="m-0 text-ink-2">
            No link to your PermaPress page on {joinOr(checkedPages)}.
            {checkedAt ? ` Checked ${formatTime(checkedAt)}.` : ''}
          </p>
          <p className="mt-1 text-ink-3">
            The link can be anywhere on your home page or About page, in a menu or the footer
            {recentPosts ? ', or in one of your five newest posts' : ''}.
          </p>
        </div>
      ) : state === 'failed' ? (
        <p className="mt-3 text-[12.5px] text-ink-2" role="status">
          Couldn’t read {site}
          {error ? `: ${error.replace(/\.$/, '')}` : ''}.
        </p>
      ) : null}

      {phrase ? (
        <div className="mt-6 text-[12.5px]">
          {phraseOpen ? (
            <div>
              <p className="m-0 text-ink-2">
                {recentPosts
                  ? `Publish a public post on ${site} containing this phrase, then check.`
                  : `Put this phrase on ${site}’s home page or About page, then check.`}
                {phraseExpiresAt ? ` It works until ${formatDay(phraseExpiresAt)}.` : ''}
              </p>
              <p className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-[13px] text-ink">{phrase}</span>
                <CopyButton text={phrase} label="the phrase" />
              </p>
            </div>
          ) : (
            <p className="m-0 text-ink-3">
              Can’t add a link?{' '}
              <button type="button" className={underlineActionClass} onClick={() => setPhraseOpen(true)}>
                {recentPosts ? 'Use a phrase in a post instead.' : 'Use a phrase instead.'}
              </button>
            </p>
          )}
        </div>
      ) : null}
    </>
  )
}

export default LinkBack
