import { useEffect, useState, type FC, type ReactNode } from 'react'
import { useItemProperty } from '@seedprotocol/react'
import {
  DEFAULT_PUBLIC_HOST,
  hostAddress,
  identityPath,
  portfolioPath,
  publicationPath,
  resolveAccent,
  type SeedRef,
  UNNAMED,
} from '@permapress/imprint'
import { Mark } from '~/components/imprint'
import { underlineActionClass } from '~/components/ui/button'
import { publicHostOrigin } from '~/helpers/publicHost'
import { checkHandle, type HandleCheck, type HandleRow, type HandleSchema, type HandlesList } from '~/helpers/handlesApi'
import { handleInput, verdictFor, type Verdict } from '~/helpers/handles'
import { cn } from '~/lib/utils'

/** The host a handle hangs off, as the page heads print it: `permapress.xyz`. */
export const HANDLE_HOST = hostAddress(publicHostOrigin ?? `https://${DEFAULT_PUBLIC_HOST}`)

/** `permapress.xyz/@kaxline`. In a row the host is grey and the handle ink; in a head, all ink. */
export const HandleAddress: FC<{ handle: string; hostClassName?: string; className?: string }> = ({
  handle,
  hostClassName = 'text-ink-3',
  className,
}) => (
  <span className={cn('font-mono', className)}>
    <span className={hostClassName}>{HANDLE_HOST}/</span>
    <span className="text-ink">@{handle}</span>
  </span>
)

const NAME_PROPERTY: Record<HandleSchema, string> = {
  identity: 'displayName',
  publication: 'name',
  portfolio: 'name',
}

const PATH: Record<HandleSchema, (seed: SeedRef) => string> = {
  identity: identityPath,
  publication: publicationPath,
  portfolio: portfolioPath,
}

const FALLBACK_NAME: Record<HandleSchema, string> = {
  identity: UNNAMED.Identity,
  publication: UNNAMED.Publication,
  portfolio: UNNAMED.Portfolio,
}

/** A page by its ids: one of the wallet's items, or only the uid a handle holds. */
export type PageRef = { schema: HandleSchema; item: { seedUid?: string; seedLocalId?: string } }

/** The page a handle opens, whether or not it is among the wallet's items. */
export const handlePage = (row: Pick<HandleRow, 'schema' | 'seedUid'>): PageRef => ({
  schema: row.schema,
  item: { seedUid: row.seedUid },
})

type TargetFacts = {
  name: string
  /** Its host address, as the page's own route prints it; null before the first Publish. */
  address: string | null
  /** The record's own colour, or the family its owner picked (0216). */
  accent: string
}

/** What a target is called, where it is and its colour; all null with no target. */
export function useTargetFacts(target: PageRef): TargetFacts
export function useTargetFacts(
  target: PageRef | null,
): TargetFacts | { name: null; address: null; accent: null }
export function useTargetFacts(
  target: PageRef | null,
): TargetFacts | { name: null; address: null; accent: null } {
  const schema = target?.schema ?? 'publication'
  const ids = { seedLocalId: target?.item.seedLocalId, seedUid: target?.item.seedUid }
  const nameProperty = NAME_PROPERTY[schema]
  const { property: name } = useItemProperty({ propertyName: nameProperty, ...ids })
  const { property: slug } = useItemProperty({ propertyName: 'slug', ...ids })
  const { property: accent } = useItemProperty({ propertyName: 'accent', ...ids })
  const nameText = typeof name?.value === 'string' && name.value.trim() ? name.value.trim() : ''
  if (!target) return { name: null, address: null, accent: null }
  const address = target.item.seedUid
    ? `${HANDLE_HOST}${PATH[schema]({
        seedUid: target.item.seedUid,
        data: { slug: typeof slug?.value === 'string' ? slug.value : '', [nameProperty]: nameText },
      })}`
    : null
  return {
    name: nameText || FALLBACK_NAME[schema],
    address,
    accent: resolveAccent(schema, { ...ids, accent: accent?.value }),
  }
}

export const TargetMark: FC<{ schema: HandleSchema; name: string; accent: string; muted?: boolean }> = ({
  schema,
  name,
  accent,
  muted,
}) =>
  schema === 'publication' ? (
    <Mark kind="pub" title={name} accent={accent} size={28} className={cn(muted && 'opacity-50')} />
  ) : (
    <Mark kind="identity" name={name} accent={accent} size={28} className={cn(muted && 'opacity-50')} />
  )

/** A link-styled button in running text (`linkish`): ink, never seal. */
export const InlineAction: FC<{ onClick: () => void; children: ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className={cn(underlineActionClass, 'font-bold text-ink')}>
    {children}
  </button>
)

const CHECK_DELAY_MS = 250

/**
 * The handle as typed and the field's verdict (0283). Lowercased on every keystroke; a shape the
 * rules refuse answers at once, and a fine one is checked with the API after a pause.
 */
export function useHandleCheck(token: string | null, own: HandlesList | null, initial = '') {
  const [value, setValue] = useState(initial)
  const [check, setCheck] = useState<HandleCheck | null>(null)
  const [failed, setFailed] = useState(false)
  const verdict = verdictFor(value, check, own)
  const needsCheck = verdict.kind === 'checking'

  useEffect(() => {
    setFailed(false)
    if (!needsCheck || !token) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      checkHandle(token, value)
        .then((answer) => {
          if (!cancelled) setCheck(answer)
        })
        .catch((err) => {
          console.warn('Handle check failed', err)
          if (!cancelled) setFailed(true)
        })
    }, CHECK_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [needsCheck, token, value])

  return {
    value,
    setValue: (raw: string) => setValue(handleInput(raw)),
    verdict: failed ? ({ kind: 'refused', text: 'Couldn’t check this handle. Try again.' } as Verdict) : verdict,
  }
}

/** The address atom (0075) with the `@` prefix, and the verdict under it. */
export const HandleField: FC<{
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  verdict: Verdict
  /** The reserved verdict's *ask support* (0283). There is no author-to-support request yet. */
  onAskSupport?: (handle: string) => void
  autoFocus?: boolean
  helper?: ReactNode
}> = ({ id, label, value, onChange, verdict, onAskSupport, autoFocus, helper }) => {
  const verdictId = `${id}-verdict`
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-bold text-ink">
        {label}
      </label>
      <div className="flex max-w-[34rem] items-baseline border-b border-field focus-within:border-b-2 focus-within:border-ink">
        <span className="font-mono text-[14px] text-ink-3">{HANDLE_HOST}/@</span>
        <input
          id={id}
          value={value}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={verdictId}
          aria-invalid={verdict.kind === 'refused' || verdict.kind === 'reserved'}
          onChange={(e) => {
            const input = e.currentTarget
            const caret = input.selectionStart
            onChange(input.value)
            // Lowercasing replaces the value; keep the caret where it was.
            requestAnimationFrame(() => {
              if (caret != null && document.activeElement === input) input.setSelectionRange(caret, caret)
            })
          }}
          className="min-w-0 flex-1 bg-transparent py-1.5 font-mono text-[14px] text-ink outline-none"
        />
      </div>
      <p id={verdictId} aria-live="polite" className="mt-1.5 min-h-[19px] text-[12.5px] text-ink-2">
        {verdict.kind === 'available' ? <b className="text-ink">Available.</b> : null}
        {verdict.kind === 'checking' ? 'Checking…' : null}
        {verdict.kind === 'refused' ? verdict.text : null}
        {verdict.kind === 'reserved' && !onAskSupport ? verdict.text : null}
        {verdict.kind === 'reserved' && onAskSupport ? (
          <>
            {verdict.text} If it’s your name or your organisation’s,{' '}
            <InlineAction onClick={() => onAskSupport(value)}>ask support</InlineAction>.
          </>
        ) : null}
      </p>
      {helper ? <p className="mt-1 text-[12.5px] text-ink-3">{helper}</p> : null}
    </div>
  )
}
