import { useEffect, useRef, useState, type FC } from 'react'
import { useSearchParams } from 'react-router'
import { useActiveAccount } from 'thirdweb/react'
import { Button, underlineActionClass } from '~/components/ui/button'
import { HandleSheet, type HandleSheetIntent } from '~/components/Handles/HandleSheet'
import RetireHandleDialog from '~/components/Handles/RetireHandleDialog'
import {
  HandleAddress,
  HandleField,
  HANDLE_HOST,
  TargetMark,
  handlePage,
  useHandleCheck,
  useTargetFacts,
  type PageRef,
} from '~/components/Handles/parts'
import {
  findTarget,
  useHandlePageStates,
  useHandles,
  useHandleTargets,
  type HandlesData,
} from '~/components/Handles/useHandles'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { checkHandle, isRefusal, retireHandle, type HandleRow } from '~/helpers/handlesApi'
import {
  HANDLE_PRICE,
  PAGE_NOT_HERE,
  allowanceLine,
  liveHandles,
  nextClaim,
  opensUntilDate,
  pageLabel,
  type HandlePageState,
  type HandlesStanding,
} from '~/helpers/handles'
import { useEasPullOnView } from '~/helpers/easSync'
import { awaitBoughtHandle } from '~/helpers/handleCheckoutReturn'
import type { HandlesList } from '~/helpers/handlesApi'
import { failureToast, outcomeToast } from '~/helpers/toast'
import { cn } from '~/lib/utils'

const Intro: FC = () => (
  <p className="m-0 max-w-[40rem] text-[14px] text-ink-2">
    A handle gives one of your pages a short address,{' '}
    <span className="font-mono text-ink">{HANDLE_HOST}/@handle</span>. You choose the page and can change it
    whenever you like. Its own address keeps working.
  </p>
)

/** How a page is named in rows, toasts and the dialog, once its name has loaded (0285). */
function useLabel(target: PageRef | null): string {
  const { name } = useTargetFacts(target)
  return target && name ? pageLabel(target.schema, name) : 'its page'
}

/** The row's meta line: the page it opens, that it left the host (0284), or that it isn't here. */
const PageLine: FC<{ page: PageRef; state: HandlePageState | null; cost: string }> = ({ page, state, cost }) => {
  const label = <b className="text-ink">{useLabel(page)}</b>
  if (state === null) return 'Loading…'
  if (state === 'unknown') return `${PAGE_NOT_HERE}${cost}`
  if (state === 'gone') return <>Opened {label}, which isn’t on the host any more. Readers get Not found.</>
  return (
    <>
      Opens {label}
      {cost}
    </>
  )
}

const RowMark: FC<{ page: PageRef }> = ({ page }) => {
  const { name, accent } = useTargetFacts(page)
  return <TargetMark schema={page.schema} name={name} accent={accent} />
}

const quietClass = cn(underlineActionClass, 'text-[12.5px] no-underline hover:underline')

const HandleRowItem: FC<{
  row: HandleRow
  /** Null until this device has answered. */
  state: HandlePageState | null
  onPoint: () => void
}> = ({ row, state, onPoint }) => {
  const page = handlePage(row)
  // Rows say *included* or nothing, never a price (0303).
  const cost = row.kind === 'included' ? ' · included' : ''
  return (
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-rule py-3 max-[760px]:[&>.rc]:pl-[42px]">
      {state === 'live' || state === 'gone' ? (
        <RowMark page={page} />
      ) : (
        <span className="size-[28px] shrink-0 rounded-full bg-wash" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-medium">
          <HandleAddress handle={row.handle} />
        </div>
        <div className="mt-0.5 text-[12.5px] text-ink-3">
          <PageLine page={page} state={state} cost={cost} />
        </div>
      </div>
      {/* No handle needs Premium to be pointed (0303). */}
      {state ? (
        <div className="rc w-full min-[761px]:w-auto">
          <button type="button" onClick={onPoint} className={quietClass}>
            {state === 'gone' ? 'Point at another page' : 'Point elsewhere'}
          </button>
        </div>
      ) : null}
    </li>
  )
}

/** Without Premium: check a handle, and buy it (0303). */
const CheckField: FC<{ token: string | null; onClaim: (handle: string) => void }> = ({ token, onClaim }) => {
  const field = useHandleCheck(token, null)
  return (
    <div className="mt-5">
      <HandleField
        id="handle-check"
        label="Check a handle"
        value={field.value}
        onChange={field.setValue}
        verdict={field.verdict}
      />
      {field.verdict.kind === 'available' ? (
        <Button type="button" variant="outline" className="mt-1" onClick={() => onClaim(field.value)}>
          Claim @{field.value}
        </Button>
      ) : null}
    </div>
  )
}

const RETURN_POLL_MS = 2000

/**
 * Back from a handle's Checkout (0303): the webhook claims the handle if it's still free, else
 * refunds. Waits for it to show in the list; if someone else holds it, says so and opens the sheet.
 */
function useCheckoutReturn(handles: HandlesData, onClaimedFirst: (intent: HandleSheetIntent) => void) {
  const [params, setParams] = useSearchParams()
  // Kept past the URL, which drops it as soon as the return is read.
  const [paidFor] = useState(() => params.get('seedUid'))
  const pageState = useHandlePageStates(paidFor ? [paidFor] : [])
  const pageGone = useRef(false)
  pageGone.current = !!paidFor && pageState(paidFor) === 'gone'
  const { ensureSession } = useBillingSession()
  const [claimed, setClaimed] = useState<{ handle: string; seedUid: string } | null>(null)
  const started = useRef(false)
  const billing = params.get('billing')
  const handle = params.get('handle')
  const seedUid = params.get('seedUid')

  // The wallet reconnects after the page loads, and there is no session to ask with until it has.
  const waiting = billing === 'success' && handles.signedOut

  useEffect(() => {
    if (!billing || waiting || started.current) return
    started.current = true
    const next = new URLSearchParams(params)
    for (const key of ['billing', 'handle', 'seedUid']) next.delete(key)
    setParams(next, { replace: true })
    if (billing === 'cancel') {
      outcomeToast('Checkout canceled. Nothing was charged.')
      return
    }
    if (billing !== 'success') return
    void (async () => {
      const token = await ensureSession()
      if (!token || !handle || !seedUid) {
        await handles.refresh()
        return
      }
      const outcome = await awaitBoughtHandle({
        handle,
        readList: () => handles.refresh(token),
        check: () => checkHandle(token, handle).catch(() => null),
        pageGone: () => pageGone.current,
        wait: () => new Promise((resolve) => window.setTimeout(resolve, RETURN_POLL_MS)),
      })
      if (outcome === 'claimed') {
        setClaimed({ handle, seedUid })
        return
      }
      if (outcome === 'claimedFirst') {
        outcomeToast(`Someone claimed @${handle} first. Your ${HANDLE_PRICE} is refunded; choose another.`)
        onClaimedFirst({ mode: 'claim', seedUid })
        return
      }
      if (outcome === 'pageGone') {
        outcomeToast(`@${handle} can’t open that page any more, so your ${HANDLE_PRICE} is refunded. Choose a page.`)
        onClaimedFirst({ mode: 'claim', handle })
        return
      }
      outcomeToast(`Payment received. @${handle} isn’t claimed yet; reload in a minute to see it.`)
    })()
    // Once per return from Checkout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billing, waiting])

  return claimed
}

/** The claim's toast once its page's name is known. */
const ClaimedOnReturn: FC<{ handle: string; target: PageRef | null }> = ({ handle, target }) => {
  const label = useLabel(target)
  const said = useRef(false)
  useEffect(() => {
    if (said.current) return
    said.current = true
    outcomeToast(`@${handle} now opens ${label}. It’s yours for good.`)
  }, [handle, label])
  return null
}

const RetireFor: FC<{
  row: HandleRow | null
  /** Null when this device can't name it. */
  target: PageRef | null
  onCancel: () => void
  onRetire: (handle: string) => Promise<void>
}> = ({ row, target, onCancel, onRetire }) => (
  <RetireHandleDialog handle={row?.handle ?? null} label={useLabel(target)} onCancel={onCancel} onRetire={onRetire} />
)

/** What the tab says a handle costs, before any are held (0303). */
function offerLine(standing: HandlesStanding, list: HandlesList): string {
  const bought = `A handle is ${HANDLE_PRICE}, once, and yours for good.`
  if (standing === 'premium' && list.used < list.included) {
    return list.purchaseAvailable ? `Your Premium includes one. More are ${HANDLE_PRICE} each, once.` : 'Your Premium includes one.'
  }
  if (!list.purchaseAvailable) return standing === 'premium' ? '' : 'Premium includes one handle.'
  return standing !== 'premium' && list.used === 0 ? `${bought} Premium includes one.` : bought
}

/** Settings › Handles (0285, 0303): the allowance, the rows, Claim a handle, and the check field. */
const HandlesSection: FC = () => {
  const account = useActiveAccount()
  const handles = useHandles()
  const { list, standing, token, error, signIn, refresh } = handles
  const targets = useHandleTargets()
  // A page published or unpublished somewhere else arrives with the next sync.
  useEasPullOnView()
  const rows = list ? liveHandles(list) : []
  const pageState = useHandlePageStates(rows.map((row) => row.seedUid))
  const [sheet, setSheet] = useState<HandleSheetIntent | null>(null)
  const [retiring, setRetiring] = useState<HandleRow | null>(null)
  const claimedOnReturn = useCheckoutReturn(handles, setSheet)

  if (!account) {
    return <p className="m-0 text-[14px] text-ink-3">Connect your wallet in the header to manage handles.</p>
  }
  if (!token) {
    return (
      <section>
        <Intro />
        <p className="mt-4 text-[14px] text-ink-2">Sign in with your connected wallet to see your handles.</p>
        <Button type="button" variant="outline" className="mt-3" onClick={() => void signIn()}>
          Sign in
        </Button>
      </section>
    )
  }
  if (error) return <p className="m-0 text-[14px] text-ink">{error}</p>
  if (!list || !standing) return <p className="m-0 text-[14px] text-ink-3">Loading handles…</p>

  const next = nextClaim(standing, list)
  const offer = offerLine(standing, list)

  const retire = async (handle: string) => {
    const result = await retireHandle(token, handle).catch((err) => {
      console.warn('Retire failed', err)
      return null
    })
    if (!result || isRefusal(result)) {
      failureToast(result?.reason ?? `Couldn’t retire @${handle}. It’s unchanged; try again.`)
      return
    }
    setRetiring(null)
    await refresh()
    const until = opensUntilDate(result.opensUntil)
    outcomeToast(`@${handle} is retired.${until ? ` It opens its page until ${until}.` : ''}`)
  }

  const rowList = (
    <ul className="m-0 list-none p-0">
      {rows.map((row) => (
        <HandleRowItem
          key={row.handle}
          row={row}
          state={pageState(row.seedUid)}
          onPoint={() => setSheet({ mode: 'point', row })}
        />
      ))}
    </ul>
  )
  const claimButton = (
    <Button type="button" variant="outline" onClick={() => setSheet({ mode: 'claim' })}>
      Claim a handle
    </Button>
  )

  return (
    <section>
      {standing === 'premium' ? <p className="mb-3.5 mt-0 text-[12.5px] text-ink-3">{allowanceLine(list)}</p> : null}

      {rows.length === 0 ? (
        <>
          <Intro />
          {offer ? <p className="mt-3 max-w-[40rem] text-[14px] text-ink-2">{offer}</p> : null}
          {next === 'none' ? null : standing === 'premium' ? (
            <div className="mt-5">{claimButton}</div>
          ) : (
            <CheckField token={token} onClaim={(handle) => setSheet({ mode: 'claim', handle })} />
          )}
        </>
      ) : (
        <>
          {rowList}
          {next !== 'none' ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {claimButton}
              <span className="text-[12.5px] text-ink-3">
                {next === 'included' ? 'One more is included.' : `Another handle is ${HANDLE_PRICE}, once.`}
              </span>
            </div>
          ) : null}
        </>
      )}

      <HandleSheet
        intent={sheet}
        handles={handles}
        onClose={() => setSheet(null)}
        onRetire={(row) => {
          setSheet(null)
          setRetiring(row)
        }}
      />
      <RetireFor
        row={retiring}
        target={retiring && pageState(retiring.seedUid) !== 'unknown' ? handlePage(retiring) : null}
        onCancel={() => setRetiring(null)}
        onRetire={retire}
      />
      {claimedOnReturn ? (
        <ClaimedOnReturn handle={claimedOnReturn.handle} target={findTarget(targets, claimedOnReturn.seedUid)} />
      ) : null}
    </section>
  )
}

export default HandlesSection
