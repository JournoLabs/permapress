import { useEffect, useState, type FC } from 'react'
import { hostAddress } from '@permapress/imprint'
import { Button, underlineActionClass } from '~/components/ui/button'
import type { Migration } from '~/helpers/republishApi'
import { formatDayTime, formatDay, formatTime } from '~/helpers/republishView'

/** A page the link-back check accepts: the wallet's identity, this title, or a handle to either. */
export type LinkablePage = { key: string; label: string; url: string }

const CopyButton: FC<{ text: string; label: string }> = ({ text, label }) => {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(t)
  }, [copied])
  return (
    <button
      type="button"
      className={underlineActionClass}
      aria-label={`Copy ${label}`}
      onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true))}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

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

const joinOr = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`

/**
 * UX §1: the link back comes first. The step names what to add and where, Check reads the site,
 * and a pass starts discovery on the server. The pass is ink, not blue: it isn't a record
 * anyone can check through Seed (principle 08).
 */
const SiteStep: FC<{
  m: Migration
  pages: LinkablePage[]
  busy: boolean
  onCheck: () => void
}> = ({ m, pages, busy, onCheck }) => {
  const lb = m.linkBack
  const [phraseOpen, setPhraseOpen] = useState(false)
  const checking = lb.state === 'checking'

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

  const checkedPages = lb.pages.length ? lb.pages.map(hostAddress) : [m.site]

  return (
    <div className="max-w-xl text-[13.5px] text-ink">
      <p className="m-0 font-mono text-[13px]">{m.site}</p>
      <h3 className="mt-5 text-[15px] font-bold tracking-tight">Link {m.site} to your PermaPress page</h3>
      <p className="mt-2 text-ink-2">
        Add a link to one of these on your site’s home page or About page, then check. Anyone reading your site can
        follow it, which is how PermaPress knows the site is yours.
      </p>
      {pages.length ? (
        <ul className="mt-4 list-none p-0">
          {pages.map((p) => (
            <li key={p.key} className="flex items-baseline gap-3 border-t border-line py-2 first:border-t-0">
              {p.label ? <span className="w-40 shrink-0 truncate">{p.label}</span> : null}
              <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink-2">{hostAddress(p.url)}</span>
              <CopyButton text={p.url} label={hostAddress(p.url)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[12.5px] text-ink-3">
          Publish your identity or this publication first: a page that isn’t published can’t be linked to.
        </p>
      )}
      {narrowScope(m) ? (
        <p className="mt-3 text-[12.5px] text-ink-3">
          The link has to be on {m.site} itself. A link elsewhere on its domain doesn’t count for it.
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="border-ink" disabled={busy || checking} onClick={onCheck}>
          Check
        </Button>
        <span className="text-[12.5px] text-ink-3" aria-live="polite">
          {checking ? `Looking at ${m.site} and its About page…` : null}
        </span>
      </div>

      {lb.state === 'not_found' ? (
        <div className="mt-3 text-[12.5px]" role="status">
          <p className="m-0 text-ink-2">
            No link to your PermaPress page on {joinOr(checkedPages)}.
            {lb.checkedAt ? ` Checked ${formatTime(lb.checkedAt)}.` : ''}
          </p>
          <p className="mt-1 text-ink-3">The link can be anywhere on either page, in a menu or the footer.</p>
        </div>
      ) : lb.state === 'failed' ? (
        <p className="mt-3 text-[12.5px] text-ink-2" role="status">
          Couldn’t read {m.site}
          {lb.error ? `: ${lb.error.replace(/\.$/, '')}` : ''}.
        </p>
      ) : null}

      <div className="mt-6 text-[12.5px]">
        {phraseOpen ? (
          <div>
            <p className="m-0 text-ink-2">
              Publish a public post on {m.site} containing this phrase, then check.
              {lb.phraseExpiresAt ? ` It works until ${formatDay(lb.phraseExpiresAt)}.` : ''}
            </p>
            <p className="mt-2 flex items-baseline gap-3">
              <span className="font-mono text-[13px] text-ink">{lb.phrase}</span>
              <CopyButton text={lb.phrase} label="the phrase" />
            </p>
          </div>
        ) : (
          <p className="m-0 text-ink-3">
            Can’t edit your home or About page?{' '}
            <button type="button" className={underlineActionClass} onClick={() => setPhraseOpen(true)}>
              Use a phrase in a post instead.
            </button>
          </p>
        )}
      </div>
    </div>
  )
}

export default SiteStep
