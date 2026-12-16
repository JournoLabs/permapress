import { FC, useEffect, useMemo, useState } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { UNNAMED, formatClipDate } from '@permapress/imprint'
import { addPostToSection, portfolioClipPosts } from '~/helpers/createPortfolio'
import { listEntryId } from '~/helpers/portfolioLists'
import { pinnedPostDate } from '~/helpers/portfolioWork'
import { attempt } from '~/helpers/toast'
import { useYourPosts, type PinnablePost } from '~/hooks/usePinnedPosts'
import { cn } from '~/lib/utils'
import { buttonVariants, underlineActionClass } from '~/components/ui/button'

// A list keeps one shape at any length: fold with Show all, Find past 12 (principle 76).
const FOLD_AT = 8
const FIND_AT = 12

const fact = 'm-0 text-[12.5px] leading-[1.55] text-ink-3'
const smallPill = buttonVariants({ variant: 'outline', size: 'chip' })
const underline = underlineActionClass

/**
 * *Your posts* under Add work (0197): the author's published posts, each added as a clip that pins
 * the version shown (0205). A post already in the portfolio is not added twice.
 */
const YourPostsPicker: FC<{
  section: IItem<any>
  sections: IItem<any>[]
  onAdded: () => void
}> = ({ section, sections, onAdded }) => {
  const { posts, loading } = useYourPosts()
  const [inPortfolio, setInPortfolio] = useState<Set<string> | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [find, setFind] = useState('')
  const sectionsKey = sections.map(listEntryId).join(',')

  useEffect(() => {
    let cancelled = false
    void portfolioClipPosts(sections)
      .then((uids) => {
        if (!cancelled) setInPortfolio(new Set(uids.map((u) => u.toLowerCase())))
      })
      .catch((err) => {
        console.warn('Reading the portfolio’s posts failed', err)
        if (!cancelled) setInPortfolio(new Set())
      })
    return () => {
      cancelled = true
    }
    // The sections' lists change as clips are added; their ids stand in for them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionsKey, posts.length])

  const query = find.trim().toLowerCase()
  const matching = useMemo(
    () => (query ? posts.filter((p) => (p.words.title || '').toLowerCase().includes(query)) : posts),
    [posts, query],
  )
  const shown = showAll || query ? matching : matching.slice(0, FOLD_AT)

  const add = async (post: PinnablePost) => {
    if (busy) return
    setBusy(post.seedUid)
    const added = await attempt('Adding the post', 'Couldn’t add that post. Nothing was added.', async () => {
      await addPostToSection(section, {
        seedUid: post.seedUid,
        versionUid: post.versionUid,
        datePublished: pinnedPostDate(post.words, post.attestedAt),
      })
      return true
    })
    if (added) onAdded()
    setBusy(null)
  }

  if (loading || inPortfolio === null) return <p className={cn(fact, 'mt-3')}>Loading your posts…</p>
  if (!posts.length) {
    return (
      <p className={cn(fact, 'mt-3')}>
        You have no published posts yet. A post can be added once it is published.
      </p>
    )
  }

  return (
    <div className="mt-3" role="group" aria-label="Your posts">
      {posts.length > FIND_AT ? (
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          placeholder="Find a post"
          aria-label="Find a post"
          className="mb-2 block w-full max-w-[320px] border-0 border-b border-field bg-transparent py-1 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-b-2 focus:border-ink focus:pb-[3px] focus:outline-none"
        />
      ) : null}
      <ul className="m-0 list-none p-0">
        {shown.map((post) => {
          const added = inPortfolio.has(post.seedUid.toLowerCase())
          const date = pinnedPostDate(post.words, post.attestedAt)
          return (
            <li key={post.seedUid} className="flex items-center gap-3 border-t border-rule py-2 first:border-t-0">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-bold leading-[1.3] text-ink">
                  {post.words.title || UNNAMED.Post}
                </div>
                <div className="text-[12.5px] text-ink-3">
                  {[`Version ${post.versionNumber}`, date ? formatClipDate(date) : ''].filter(Boolean).join(' · ')}
                </div>
              </div>
              {added ? (
                <span className="whitespace-nowrap text-[12.5px] text-ink-3">In this portfolio</span>
              ) : (
                <button
                  type="button"
                  className={smallPill}
                  disabled={!!busy}
                  onClick={() => void add(post)}
                  aria-label={`Add ${post.words.title || 'this post'}`}
                >
                  {busy === post.seedUid ? 'Adding…' : 'Add'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {query && !matching.length ? <p className={fact}>No post’s title has “{find.trim()}”.</p> : null}
      {!query && !showAll && matching.length > FOLD_AT ? (
        <button type="button" className={cn(underline, 'mt-1 text-[12.5px]')} onClick={() => setShowAll(true)}>
          Show all {matching.length}
        </button>
      ) : null}
    </div>
  )
}

export default YourPostsPicker
