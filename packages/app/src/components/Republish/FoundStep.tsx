import { useId, useState, type FC } from 'react'
import { Check, Circle } from 'lucide-react'
import { hostAddress } from '@permapress/imprint'
import ArrivingRow from '~/components/Page/ArrivingRow'
import { Button, underlineActionClass } from '~/components/ui/button'
import { useListMotion } from '~/hooks/useListMotion'
import {
  RepublishRefusal,
  type Candidate,
  type DiscoveryLogEntry,
  type ExcludedReason,
  type Migration,
} from '~/helpers/republishApi'
import { excludedGroups, formatDayYear, isInspected, postCounts } from '~/helpers/republishView'

const SOURCE: Record<string, string> = {
  sitemap: 'A sitemap',
  'feed-page': 'The feed, page by page',
  crawl: 'Links from your pages',
  listing: 'Pages you added',
  pasted: 'Addresses you pasted',
}

function sourceLabel(entry: DiscoveryLogEntry, platform: Migration['platform']): string {
  if (entry.source === 'platform') {
    if (platform === 'substack') return 'Substack’s archive'
    if (platform === 'ghost') return 'Ghost’s post sitemap'
    if (platform === 'wordpress') return 'WordPress’s post sitemap'
    return 'The site’s own list'
  }
  return SOURCE[entry.source] ?? entry.source
}

/** *15, all also in the sitemap* when a source found posts others had; *none* when it found nothing. */
function sourceCount(entry: DiscoveryLogEntry): string {
  if (entry.error) return entry.error
  const found = entry.found ?? 0
  const added = entry.added ?? found
  if (!found) return 'none'
  if (added === found) return String(found)
  if (added === 0) return `${found}, all found already`
  return `${found}, ${added} new`
}

const pathOf = (url: string) => {
  try {
    const u = new URL(url)
    return u.pathname + u.search
  } catch {
    return url
  }
}

const CandidateRow: FC<{
  c: Candidate
  box?: { checked: boolean; onChange: (on: boolean) => void; disabled: boolean }
  site: string
  note?: string
}> = ({ c, box, site, note }) => (
  <div className="flex items-baseline gap-3 border-t border-line py-2 text-[13px] first:border-t-0">
    {box ? (
      <input
        type="checkbox"
        className="mt-0.5 size-3.5 shrink-0 accent-ink"
        checked={box.checked}
        disabled={box.disabled}
        aria-label={`Publish ${c.title || c.url}`}
        onChange={(e) => box.onChange(e.target.checked)}
      />
    ) : null}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-ink">{c.title || 'Untitled'}</span>
      <span className="block truncate font-mono text-[11.5px] text-ink-3">{pathOf(c.url)}</span>
      {note ? <span className="block text-[12px] text-ink-3">{note}</span> : null}
    </span>
    <span className="shrink-0 whitespace-nowrap text-[12px] text-ink-3">
      {c.datePublished ? formatDayYear(c.datePublished) : 'No date'}
    </span>
    {box ? (
      <a href={c.url} target="_blank" rel="noreferrer" className={underlineActionClass} aria-label={`Look at ${c.title} on ${site}`}>
        Look
      </a>
    ) : null}
  </div>
)

/** A row's per-reason sentence: the duplicate's publisher, or what kept the page from being read. */
function rowNote(c: Candidate): string | undefined {
  if (c.excludedReason === 'duplicate' && c.duplicateOf) {
    return c.duplicateOf.by === 'auto-publish' ? 'Published by Auto-publish' : 'Published by an earlier Re-publish'
  }
  if (c.excludedReason === 'unreadable') return c.inspectError || undefined
  return undefined
}

type Props = {
  m: Migration
  candidates: Candidate[]
  publicationName: string
  busy: boolean
  /** The ids the selection holds, for the *looked cut short* boxes. */
  selected: ReadonlySet<number>
  onPick: (candidateId: number, on: boolean) => void
  onAddSources: (body: { listingUrls?: string[]; urls?: string[] }) => Promise<unknown>
  onRetry: () => void
}

/**
 * UX §2: discovery and Inspect run on the server, so the step says the author can close the page,
 * then what was found, where PermaPress looked, and what it won't publish and why.
 */
const FoundStep: FC<Props> = ({ m, candidates, publicationName, busy, selected, onPick, onAddSources, onRetry }) => {
  const [open, setOpen] = useState<ExcludedReason | null>(null)
  const counts = postCounts(m.counts)
  const done = isInspected(m)
  const rows = done ? candidates : []
  const motion = useListMotion(rows, (c) => String(c.id), done)

  if (m.status === 'failed') {
    return (
      <div className="max-w-xl text-[13.5px]">
        <p className="m-0 text-ink">
          Couldn’t read {m.site}
          {m.failure ? `: ${m.failure.replace(/\.$/, '')}` : ''}.
        </p>
        <Button type="button" variant="outline" className="mt-4" disabled={busy} onClick={onRetry}>
          Try again
        </Button>
      </div>
    )
  }

  if (!done) {
    const reading = m.status === 'inspecting'
    return (
      <div className="max-w-xl text-[13.5px] text-ink">
        <p className="m-0 font-semibold">Finding posts on {m.site}</p>
        <ol className="mt-3 list-none space-y-1.5 p-0">
          <li className="flex items-baseline gap-2">
            <Check className="size-3.5 shrink-0 text-ink" aria-hidden />
            <span className="w-40">Linked</span>
            <span className="font-mono text-[12px] text-ink-3">
              {m.linkBack.verifiedByUrl ? hostAddress(m.linkBack.verifiedByUrl) : m.site}
            </span>
          </li>
          <li className="flex items-baseline gap-2">
            {reading ? (
              <Check className="size-3.5 shrink-0 text-ink" aria-hidden />
            ) : (
              <Circle className="size-3.5 shrink-0 text-ink-3" aria-hidden />
            )}
            <span className="w-40">Finding posts</span>
            <span className="text-[12.5px] text-ink-3">{m.counts.total} found</span>
          </li>
          <li className="flex items-baseline gap-2">
            <Circle className={`size-3.5 shrink-0 ${reading ? 'text-ink' : 'text-ink-3'}`} aria-hidden />
            <span className={`w-40 ${reading ? '' : 'text-ink-3'}`}>Reading each post</span>
            {reading ? (
              <span className="text-[12.5px] text-ink-3">
                {counts.read} of {m.counts.total}
              </span>
            ) : null}
          </li>
        </ol>
        <p className="mt-5 text-[12.5px] text-ink-3">
          You can close this. Finding posts carries on, and it’s on the Re-publish tab when you come back.
        </p>
      </div>
    )
  }

  const groups = excludedGroups(m.counts.excluded, publicationName)
  const byReason = (reason: ExcludedReason) => motion.rows.filter((c) => c.excludedReason === reason)

  return (
    <div className="max-w-2xl text-[13.5px] text-ink">
      <p className="m-0 font-semibold">
        {counts.posts ? `Found ${counts.posts === 1 ? '1 post' : `${counts.posts} posts`} on ${m.site}.` : `No posts found on ${m.site}.`}
      </p>

      <h3 className="mt-6 text-[12.5px] font-semibold text-ink-3">Where PermaPress looked</h3>
      <ul className="mt-2 list-none p-0">
        {m.discoveryLog.map((entry, i) => (
          <li key={`${entry.source}-${entry.url ?? i}`} className="flex items-baseline gap-3 py-0.5 text-[13px]">
            <span className="w-56 shrink-0">{sourceLabel(entry, m.platform)}</span>
            <span className="text-ink-3">
              {entry.url && !entry.found ? <span className="font-mono text-[12px]">{hostAddress(entry.url)} · </span> : null}
              {sourceCount(entry)}
            </span>
          </li>
        ))}
      </ul>

      {counts.posts ? (
        <ul className="mt-6 list-none p-0">
          <li className="flex items-baseline gap-3 py-1">
            <span className="w-10 text-right font-mono text-[13px]">{counts.public}</span>
            <span>public posts</span>
          </li>
          {groups.map((g) => (
            <li key={g.reason} className="py-1">
              <div className="flex items-baseline gap-3">
                <span className="w-10 text-right font-mono text-[13px]">{g.count}</span>
                <span className="flex-1">{g.label}</span>
                <button
                  type="button"
                  className={underlineActionClass}
                  aria-expanded={open === g.reason}
                  onClick={() => setOpen(open === g.reason ? null : g.reason)}
                >
                  {open === g.reason ? 'Hide' : 'Show'}
                </button>
              </div>
              {open === g.reason ? (
                <div className="mb-2 ml-13 mt-2">
                  {g.sentence ? <p className="m-0 mb-2 text-[12.5px] text-ink-3">{g.sentence}</p> : null}
                  {byReason(g.reason).map((c) => (
                    <ArrivingRow
                      key={c.id}
                      delayMs={motion.arrivals.get(String(c.id))}
                      leaving={motion.leaving.has(String(c.id))}
                      onLeft={() => motion.onLeft(String(c.id))}
                    >
                      <CandidateRow
                        c={c}
                        site={m.site}
                        note={rowNote(c)}
                        box={
                          // Only *looked cut short* may be ticked: the rest the product won't publish (principle 15).
                          g.reason === 'access_unknown'
                            ? { checked: selected.has(c.id), disabled: busy, onChange: (on) => onPick(c.id, on) }
                            : undefined
                        }
                      />
                    </ArrivingRow>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <ExpectedMore site={m.site} busy={busy} onAddSources={onAddSources} />
    </div>
  )
}

type Refused = { url: string; reason: string }

const ExpectedMore: FC<{
  site: string
  busy: boolean
  onAddSources: Props['onAddSources']
}> = ({ site, busy, onAddSources }) => {
  const listingId = useId()
  const pasteId = useId()
  const [listing, setListing] = useState('')
  const [pasted, setPasted] = useState('')
  const [refused, setRefused] = useState<Refused[]>([])
  const [error, setError] = useState<string | null>(null)

  const send = async (body: { listingUrls?: string[]; urls?: string[] }, clear: () => void) => {
    setRefused([])
    setError(null)
    try {
      await onAddSources(body)
      clear()
    } catch (err) {
      if (err instanceof RepublishRefusal && Array.isArray(err.extra.refused)) {
        setRefused(err.extra.refused as Refused[])
      } else setError(err instanceof Error ? err.message : String(err))
    }
  }
  const lines = pasted
    .split(/\s+/)
    .map((l) => l.trim())
    .filter(Boolean)

  return (
    <div className="mt-8 border-t border-line pt-5">
      <p className="m-0 text-ink-2">
        Expected more? PermaPress finds posts through the pages your site lists them on. Add a page that lists them, or
        paste their addresses.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor={listingId}>
            Add a page that lists posts
          </label>
          <input
            id={listingId}
            className="imprint-field font-mono text-[13px]"
            placeholder={`${site}/tag/essays`}
            value={listing}
            disabled={busy}
            onChange={(e) => setListing(e.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !listing.trim()}
          onClick={() => void send({ listingUrls: [listing.trim()] }, () => setListing(''))}
        >
          Add
        </Button>
      </div>
      <div className="mt-4">
        <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor={pasteId}>
          Paste post addresses
        </label>
        <textarea
          id={pasteId}
          rows={3}
          className="imprint-field font-mono text-[12.5px]"
          placeholder="One address per line"
          value={pasted}
          disabled={busy}
          onChange={(e) => setPasted(e.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          className="mt-2"
          disabled={busy || lines.length === 0}
          onClick={() => void send({ urls: lines }, () => setPasted(''))}
        >
          Add {lines.length === 1 ? '1 address' : `${lines.length} addresses`}
        </Button>
      </div>
      {refused.length ? (
        <ul className="mt-3 list-none p-0 text-[12.5px]" role="alert">
          {refused.map((r) => (
            <li key={r.url} className="py-0.5">
              <span className="font-mono text-ink-2">{hostAddress(r.url)}</span>{' '}
              <span className="text-ink-3">{r.reason}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p className="mt-3 text-[12.5px] text-ink-2" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default FoundStep
