import { useId, useState, type FC, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, underlineActionClass } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { createMigration, RepublishRefusal, type Migration } from '~/helpers/republishApi'

/** Where a Re-publish opens: its pipeline's tab once it has one, else its own page. */
export const republishPath = (m: Pick<Migration, 'id' | 'pipelineId'>) =>
  m.pipelineId != null ? `/auto-publish/${m.pipelineId}?tab=republish` : `/auto-publish/republish/${m.id}`

/** The site a feed's address belongs to, as the author types it: `ghost.test`. */
export function siteOfFeed(feedUrl: string | null | undefined): string {
  if (!feedUrl) return ''
  try {
    return new URL(feedUrl).host
  } catch {
    return ''
  }
}

/** The server reads an address; a bare `example.com` is the https site. */
export const sourceUrlOf = (typed: string) => {
  const t = typed.trim()
  return /^https?:\/\//i.test(t) ? t : `https://${t}`
}

/** UX §1's one field, labelled **Site**, with its hint. */
export const SiteField: FC<{
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  autoFocus?: boolean
}> = ({ value, onChange, disabled, autoFocus }) => {
  const id = useId()
  return (
    <div className="max-w-xl">
      <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor={id}>
        Site
      </label>
      <input
        id={id}
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        className="imprint-field font-mono text-[13px] tracking-tight"
        placeholder="example.com"
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="mt-1.75 text-[12.5px] text-ink-3">
        The address of your site, or the part of it you want to re-publish, like example.substack.com or
        medium.com/@name. PermaPress reads only what anyone can read there, and changes nothing.
      </p>
    </div>
  )
}

/** A create's refusal: a 409 links to the Re-publish the site already has. */
function refusalOf(err: unknown): { text: string; existing: number | null } {
  if (err instanceof RepublishRefusal) {
    const existing = typeof err.extra.migrationId === 'number' ? err.extra.migrationId : null
    return { text: err.message, existing: err.status === 409 ? existing : null }
  }
  return { text: err instanceof Error ? err.message : String(err), existing: null }
}

const Refusal: FC<{ refusal: { text: string; existing: number | null } | null }> = ({ refusal }) =>
  refusal ? (
    <p className="mt-3 text-[12.5px] text-ink-2" role="alert">
      {refusal.text}{' '}
      {refusal.existing != null ? (
        <Link to={`/auto-publish/republish/${refusal.existing}`} className={underlineActionClass}>
          Open it
        </Link>
      ) : null}
    </p>
  ) : null

/**
 * The Re-publish tab's first visit, from a pipeline (UX *Where it lives*): the fact, the Site
 * field prefilled with the feed's site, and **Start a Re-publish**.
 */
export const RepublishStart: FC<{
  feedSite: string
  onStart: (sourceUrl: string) => Promise<unknown>
  busy: boolean
  /** The last Re-publish's end, when it was cancelled before anything was approved. */
  endedFact?: string
}> = ({ feedSite, onStart, busy, endedFact }) => {
  const [site, setSite] = useState(feedSite)
  const [refusal, setRefusal] = useState<{ text: string; existing: number | null } | null>(null)
  const start = async () => {
    setRefusal(null)
    try {
      await onStart(sourceUrlOf(site))
    } catch (err) {
      setRefusal(refusalOf(err))
    }
  }
  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-10">
      {endedFact ? <p className="m-0 mb-5 text-[13.5px] font-semibold text-ink">{endedFact}</p> : null}
      <p className="m-0 text-[15px] leading-snug text-ink">
        Auto-publish publishes what arrives while it’s on. To publish your earlier posts from {feedSite || 'your site'},
        re-publish them.
      </p>
      <p className="mt-2 text-[12.5px] text-ink-3">A Re-publish runs whether Auto-publish is on or off.</p>
      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault()
          void start()
        }}
      >
        <SiteField value={site} onChange={setSite} disabled={busy} />
        <Button type="submit" variant="outline" className="mt-4" disabled={busy || !site.trim()}>
          Start a Re-publish
        </Button>
        <Refusal refusal={refusal} />
      </form>
    </div>
  )
}

export type PublicationOption = { seedUid: string; name: string }

/**
 * **Re-publish a site** from the Auto-publish list: the site and the publication, then the
 * Re-publish opens on its tab (its own page until discovery has made its pipeline).
 */
export const RepublishSiteDialog: FC<{
  open: boolean
  onOpenChange: (open: boolean) => void
  publications: PublicationOption[]
  /** What the list says when the wallet holds no published title. */
  noPublications?: ReactNode
}> = ({ open, onOpenChange, publications, noPublications }) => {
  const navigate = useNavigate()
  const { ensureSession } = useBillingSession()
  const [site, setSite] = useState('')
  const [publication, setPublication] = useState('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<{ text: string; existing: number | null } | null>(null)
  const pubId = useId()
  const chosen = publication || publications[0]?.seedUid || ''

  const submit = async () => {
    setRefusal(null)
    setBusy(true)
    try {
      const token = await ensureSession()
      if (!token) throw new Error('Sign in to billing to re-publish a site.')
      const m = await createMigration(token, { publicationSeedUid: chosen, sourceUrl: sourceUrlOf(site) })
      onOpenChange(false)
      navigate(republishPath(m))
    } catch (err) {
      setRefusal(refusalOf(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent aria-describedby={undefined} className="w-[min(34rem,calc(100vw-2rem))]">
        <DialogTitle>Re-publish a site</DialogTitle>
        <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
          PermaPress finds the posts on your site, and publishes the ones you choose to the publication. Nothing publishes until you approve it.
        </DialogDescription>
        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <SiteField value={site} onChange={setSite} disabled={busy} autoFocus />
          <div className="max-w-xl">
            <label className="mb-1.75 block text-[12.5px] font-semibold text-ink-3" htmlFor={pubId}>
              Publication
            </label>
            {publications.length ? (
              <select
                id={pubId}
                className="imprint-field"
                value={chosen}
                disabled={busy}
                onChange={(e) => setPublication(e.target.value)}
              >
                {publications.map((p) => (
                  <option key={p.seedUid} value={p.seedUid}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="m-0 text-[12.5px] text-ink-3">{noPublications}</p>
            )}
          </div>
          <Refusal refusal={refusal} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={busy}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="outline" disabled={busy || !site.trim() || !chosen}>
              Re-publish
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
