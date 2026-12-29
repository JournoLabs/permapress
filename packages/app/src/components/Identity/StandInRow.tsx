import { createContext, useContext, useMemo, useState, type FC, type ReactNode } from 'react'
import { relationUid, shortenHex, UNNAMED } from '@permapress/imprint'
import type { IItem } from '@seedprotocol/sdk'
import { cancelAsk, endAsOwner } from '~/claim/standInClaims'
import { useStandInClaims, type StandInClaim } from '~/claim/useStandInClaims'
import { AskToClaimDialog, COPY_REFUSED, copyClaimLink, OwnIdentityDialog } from '~/components/Identity/AskToClaimDialog'
import IdentityListItem from '~/components/Identity/IdentityListItem'
import { StateAction } from '~/components/imprint'
import { inkVerbClass } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { dayjs } from '~/helpers'
import { useFeature } from '~/helpers/features'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { publicHostOrigin } from '~/helpers/publicHost'
import { recordName } from '~/helpers/recordName'
import { delayedCommitToast, failureToast } from '~/helpers/toast'
import { useOwnedIdentityRows } from '~/hooks/useOwnedIdentityRows'
import { useOwnedItems } from '~/hooks/useOwnedList'
import { useRevokedSeeds } from '~/hooks/useRevokedSeeds'
import { cn } from '~/lib/utils'

export const keptFor = (i: IItem<any>): string | null =>
  relationUid((i as { keptFor?: unknown }).keptFor)?.toLowerCase() ?? null

type OwnIdentity = { uid: string; name: string }
type Claims = ReturnType<typeof useStandInClaims> & {
  /** The owner's published identities, stand-ins left out. */
  own: OwnIdentity[]
  revoked: ReadonlyMap<string, number>
}
/** Null while stand-in claims are off. */
const ClaimsContext = createContext<Claims | null>(null)

const ClaimsProvider: FC<{ items: readonly IItem<any>[]; children: ReactNode }> = ({ items, children }) => {
  const { claims, refresh } = useStandInClaims(items.flatMap((i) => i.seedUid ?? []))
  const { owned } = useOwnedIdentityRows()
  const revoked = useRevokedSeeds(owned.flatMap((i) => i.seedUid ?? []))
  const value = useMemo(() => {
    const own = owned.flatMap((i) =>
      i.seedUid && !i.keptFor && !revoked.has(i.seedUid) ? [{ uid: i.seedUid, name: i.name }] : [],
    )
    return { claims, refresh, own, revoked }
  }, [claims, refresh, owned, revoked])
  return <ClaimsContext.Provider value={value}>{children}</ClaimsContext.Provider>
}

/** The bylines the owner's publications keep, apart from who the owner is (0246). */
export const StandInSection: FC<{ items: readonly IItem<any>[]; children: ReactNode }> = ({ items, children }) => {
  const claimsOn = useFeature('stand-in-claims')
  const rows = <div className="border-t border-rule">{children}</div>
  return (
    <section className="mt-8">
      <h2 className="text-[15px] font-bold tracking-tight text-ink">Kept bylines</h2>
      <p className="mb-3 mt-1 text-[12.5px] text-ink-3">
        Names your publications print for contributors until they claim them.
      </p>
      {claimsOn ? <ClaimsProvider items={items}>{rows}</ClaimsProvider> : rows}
    </section>
  )
}

/** The day of a record, from unix seconds. */
const day = (at: number) => dayjs(at * 1000).format('D MMM YYYY')
const verbClass = cn(inkVerbClass, 'border-0 bg-transparent px-0 py-0.5 text-[12.5px] whitespace-nowrap')

function claimLine({ state, claimer }: StandInClaim, name: string): ReactNode {
  const who = <b className="font-semibold text-ink-2">{claimer?.name ?? UNNAMED.Identity}</b>
  switch (state.kind) {
    case 'asked':
      return (
        <span>
          Asked to claim {day(state.askedAt)}. {state.link ? `Waiting for ${name}.` : 'The link isn’t on this device.'}
        </span>
      )
    case 'claimed':
      return (
        <span>
          Claimed by {who}
          {state.own ? (
            ', your identity'
          ) : claimer?.wallet ? (
            <>
              {' · '}
              <span className="font-mono">{shortenHex(claimer.wallet)}</span>
            </>
          ) : null}
          {` · ${day(state.claimedAt)}.`}
        </span>
      )
    case 'none':
      return state.givenBack ? (
        <span>
          {who} gave it back {day(state.givenBack.at)}. Not claimed.
        </span>
      ) : undefined
  }
}

type Open = { kind: 'ask' } | { kind: 'own'; identity: OwnIdentity } | null

const ClaimedRow: FC<{ item: IItem<any>; uid: string; keeper: string | null; claims: Claims }> = ({
  item,
  uid,
  keeper,
  claims: { claims, refresh, own },
}) => {
  const [open, setOpen] = useState<Open>(null)
  // Inside the Undo window: the row reads as it will, and offers nothing.
  const [ending, setEnding] = useState(false)
  const name = recordName(item as { displayName?: string }, UNNAMED.Identity)
  const claim = claims.get(uid)

  const end = (write: (standInUid: string) => Promise<void>, text: string, failure: string) => {
    setEnding(true)
    delayedCommitToast({
      text,
      undone: () => setEnding(false),
      commit: async () => {
        try {
          await write(uid)
        } catch (err) {
          throw new Error(`${failure} ${formatPublishFailureMessage(err)}`.trim())
        } finally {
          await refresh(uid)
          setEnding(false)
        }
      },
    })
  }

  let actions: ReactNode = null
  if (claim === 'failed') {
    actions = <StateAction onClick={() => void refresh(uid)}>Try again</StateAction>
  } else if (claim && !ending) {
    const { state, claimer } = claim
    if (state.kind === 'none') {
      actions = (
        <>
          <StateAction onClick={() => setOpen({ kind: 'ask' })}>Ask {name} to claim it</StateAction>
          {own.length ? (
            <DropdownMenu>
              <DropdownMenuTrigger className={verbClass}>It’s one of mine</DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-72 w-64 overflow-y-auto">
                {own.map((identity) => (
                  <DropdownMenuItem key={identity.uid} onSelect={() => setOpen({ kind: 'own', identity })}>
                    That’s {identity.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </>
      )
    } else if (state.kind === 'asked') {
      const { link } = state
      actions = (
        <>
          {link ? (
            <StateAction onClick={async () => void ((await copyClaimLink(link)) || failureToast(COPY_REFUSED))}>
              Copy link
            </StateAction>
          ) : (
            <StateAction onClick={() => setOpen({ kind: 'ask' })}>Ask again</StateAction>
          )}
          <button
            type="button"
            className={verbClass}
            onClick={() => end(cancelAsk, 'Ask cancelled. The link no longer works.', 'Couldn’t cancel the ask.')}
          >
            Cancel ask
          </button>
        </>
      )
    } else {
      const page = claimer && publicHostOrigin ? publicHostOrigin + claimer.path : null
      actions = (
        <>
          {page ? (
            <a
              href={page}
              target="_blank"
              rel="noopener noreferrer"
              className={verbClass}
              onClick={(e) => {
                e.preventDefault()
                void openExternalUrl(page)
              }}
            >
              View page
            </a>
          ) : null}
          <button
            type="button"
            className={verbClass}
            onClick={() =>
              end(
                endAsOwner,
                `Claim ended. ${keeper ?? 'Your publication'}’s posts by ${name} show the kept byline again.`,
                'Couldn’t end the claim.',
              )
            }
          >
            End the claim
          </button>
        </>
      )
    }
  }

  const known = claim !== undefined && claim !== 'failed' ? claim : null
  const dialog = {
    standInUid: uid,
    name,
    askUids: known && known.state.kind !== 'none' ? known.state.askUids : [],
    onChanged: () => refresh(uid),
    onClose: () => setOpen(null),
  }
  return (
    <>
      <IdentityListItem
        item={item}
        keptBy={keeper ?? 'your publication'}
        claimLine={known && !ending ? claimLine(known, name) : undefined}
        claimUnread={!known}
        actions={actions ?? <></>}
      />
      {open?.kind === 'ask' ? <AskToClaimDialog {...dialog} /> : null}
      {open?.kind === 'own' ? <OwnIdentityDialog {...dialog} identity={open.identity} /> : null}
    </>
  )
}

/** A stand-in's row names the publication that keeps it (0246), and who claimed it (0348). */
export const StandInRow: FC<{ item: IItem<any> }> = ({ item }) => {
  const claims = useContext(ClaimsContext)
  const { items: publications } = useOwnedItems('Publication')
  const ref = keptFor(item)
  const publication = publications.find((p) => p.seedUid?.toLowerCase() === ref || p.seedLocalId?.toLowerCase() === ref)
  const keeper = publication ? recordName(publication, UNNAMED.Publication) : null
  // An Ask names a published record, so a draft or an unpublished one offers nothing.
  if (claims && item.seedUid && !claims.revoked.has(item.seedUid)) {
    return <ClaimedRow item={item} uid={item.seedUid} keeper={keeper} claims={claims} />
  }
  return <IdentityListItem item={item} keptBy={keeper ?? 'your publication'} />
}
