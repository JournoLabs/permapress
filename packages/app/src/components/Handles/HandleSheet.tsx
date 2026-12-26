import { useId, useState, type FC } from 'react'
import { Link } from 'react-router'
import { ItemSheetFrame, SheetHeader, useSheetPresence } from '~/components/Page/ItemSheet'
import { Button, underlineActionClass } from '~/components/ui/button'
import {
  buyHandle,
  claimHandle,
  isRefusal,
  pointHandle,
  undoClaim,
  type HandleRow,
} from '~/helpers/handlesApi'
import {
  PAGE_NOT_HERE,
  SCHEMA_KIND,
  changesLine,
  handleSheetState,
  nextChangeSentence,
  nextClaim,
  pageLabel,
  sameUid,
  type HandlePageState,
} from '~/helpers/handles'
import { billingSettingsUrl, openStripeUrl } from '~/helpers/billingUrls'
import { settingsPath } from '~/pages/settingsTabs'
import { outcomeToast, undoAfterToast } from '~/helpers/toast'
import { cn } from '~/lib/utils'
import { HandleAddress, HandleField, InlineAction, TargetMark, handlePage, useHandleCheck, useTargetFacts } from './parts'
import { findTarget, useHandlePageStates, useHandleTargets, type HandleTarget, type HandlesData } from './useHandles'

/** What the sheet is for: claiming (from Settings, the check field or a page head), or pointing. */
export type HandleSheetIntent =
  | { mode: 'claim'; handle?: string; seedUid?: string }
  | { mode: 'point'; row: HandleRow }

const TargetOption: FC<{
  target: HandleTarget
  checked: boolean
  onChoose: (seedUid: string) => void
}> = ({ target, checked, onChoose }) => {
  const { name, address, accent } = useTargetFacts(target)
  const id = useId()
  return (
    <li>
      <label
        htmlFor={id}
        aria-disabled={!target.live || undefined}
        className={cn(
          'flex items-center gap-3 rounded-[8px] px-2 py-2.5',
          target.live ? 'cursor-pointer hover:bg-wash' : 'cursor-default',
        )}
      >
        <input
          id={id}
          type="radio"
          name="handle-target"
          disabled={!target.live}
          checked={checked}
          onChange={() => onChoose(target.item.seedUid)}
          className="size-4 shrink-0 accent-ink"
        />
        <TargetMark schema={target.schema} name={name} accent={accent} muted={!target.live} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px]">
            <b className={target.live ? 'text-ink' : 'text-ink-3'}>{name}</b>
            <span className="text-[12px] text-ink-3"> · {SCHEMA_KIND[target.schema]}</span>
          </span>
          {target.live && address ? (
            <span className="block truncate font-mono text-[12px] text-ink-3">{address}</span>
          ) : (
            <span className="block text-[12.5px] text-ink-3">A handle can open it once it’s published.</span>
          )}
        </span>
      </label>
    </li>
  )
}

/** The handle's page as fixed text, while it can't open a different one (0303). */
const FixedPage: FC<{ row: HandleRow; state: HandlePageState | null }> = ({ row, state }) => {
  const { name, address, accent } = useTargetFacts(handlePage(row))
  if (state === null) return <p className="m-0 text-[13.5px] text-ink-3">Loading…</p>
  if (state === 'unknown') return <p className="m-0 text-[13.5px] text-ink-2">{PAGE_NOT_HERE}.</p>
  return (
    <div className="flex items-center gap-3">
      <TargetMark schema={row.schema} name={name} accent={accent} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px]">
          <b className="text-ink">{name}</b>
          <span className="text-[12px] text-ink-3"> · {SCHEMA_KIND[row.schema]}</span>
        </span>
        <span className="block truncate font-mono text-[12px] text-ink-3">{address}</span>
      </span>
    </div>
  )
}

const HandleSheetBody: FC<{
  titleId: string
  intent: HandleSheetIntent
  handles: HandlesData
  onClose: () => void
  onRetire?: (row: HandleRow) => void
}> = ({ titleId, intent, handles, onClose, onRetire }) => {
  const { token, list, standing, refresh } = handles
  const targets = useHandleTargets()
  const field = useHandleCheck(token, list, intent.mode === 'claim' ? (intent.handle ?? '') : '')
  const pointRow = intent.mode === 'point' ? intent.row : null
  const pageState = useHandlePageStates(pointRow ? [pointRow.seedUid] : [])
  const page = pointRow ? pageState(pointRow.seedUid) : null
  // The page the sheet was opened from, until another is picked. It counts only while it's live.
  const [chosenUid, setChosenUid] = useState((intent.mode === 'claim' ? intent.seedUid : intent.row.seedUid) ?? null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  const live = targets.filter((t) => t.live)
  const notYet = targets.filter((t) => !t.live)
  const chosen = findTarget(live, chosenUid)
  const { name: chosenName } = useTargetFacts(chosen)
  const chosenLabel = chosen && chosenName ? pageLabel(chosen.schema, chosenName) : ''
  const handle = intent.mode === 'claim' ? field.value : intent.row.handle
  // The included claim while Premium has it, else one bought in Checkout (0303).
  const claimKind = standing && list ? nextClaim(standing, list) : 'none'
  const canSend = !!token && !busy
  const { verb, footer, ready, outOfChanges, spendsChange, canUndo } = handleSheetState(
    pointRow
      ? { mode: 'point', row: pointRow, page, chosenUid: chosen?.item.seedUid ?? null, canSend }
      : {
          mode: 'claim',
          claim: claimKind,
          handleAvailable: field.verdict.kind === 'available',
          chosenUid: chosen?.item.seedUid ?? null,
          canSend,
        },
  )

  /** Stripe Checkout for the handle; nothing holds it while the author pays (0303). */
  const buy = async (tok: string, seedUid: string) => {
    const back = { handle, seedUid }
    const result = await buyHandle(
      tok,
      handle,
      seedUid,
      billingSettingsUrl('handles', { billing: 'success', ...back }),
      billingSettingsUrl('handles', { billing: 'cancel' }),
    )
    if (isRefusal(result)) {
      setRefusal(result.reason)
      return
    }
    openStripeUrl(result.url)
  }

  const submit = async () => {
    if (!ready || !token || !chosen) return
    const seedUid = chosen.item.seedUid
    const label = chosenLabel
    setBusy(true)
    setRefusal(null)
    try {
      if (intent.mode === 'claim' && claimKind === 'buy') {
        await buy(token, seedUid)
        return
      }
      const result =
        intent.mode === 'claim'
          ? await claimHandle(token, handle, seedUid)
          : await pointHandle(token, handle, seedUid)
      if (isRefusal(result)) {
        setRefusal(result.reason)
        return
      }
      await refresh()
      onClose()
      if (intent.mode === 'claim') {
        undoAfterToast({
          text: `@${handle} now opens ${label}.`,
          undo: async () => {
            const undone = await undoClaim(token, handle)
            await refresh()
            if (isRefusal(undone)) throw new Error(undone.reason)
          },
          undoFailed: `Couldn’t undo. @${handle} still opens ${label}.`,
        })
      } else {
        const before = intent.row.seedUid
        const text = `@${handle} now opens ${label}. Readers see it within a minute.`
        if (!canUndo) {
          outcomeToast(text)
          return
        }
        undoAfterToast({
          text,
          undo: async () => {
            const back = await pointHandle(token, handle, before)
            await refresh()
            if (isRefusal(back)) throw new Error(back.reason)
          },
          undoFailed: `Couldn’t undo. @${handle} still opens ${label}.`,
        })
      }
    } catch (err) {
      console.warn('Handle save failed', err)
      setRefusal(
        intent.mode === 'claim'
          ? 'Couldn’t claim this handle. Nothing changed; try again.'
          : 'Couldn’t point this handle. It still opens the same page; try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  // Without Premium, and before its included claim is used, Premium is the other way to a handle.
  const premiumOffer = intent.mode === 'claim' && claimKind === 'buy' && standing !== 'premium' && list?.used === 0
  const retirable = intent.mode === 'point' && !!onRetire

  return (
    <div className="flex min-h-full flex-col">
      <SheetHeader onClose={onClose}>
        <h2 id={titleId} className="m-0 text-[15px] font-extrabold text-ink">
          {intent.mode === 'claim' ? 'Claim a handle' : 'Point elsewhere'}
        </h2>
      </SheetHeader>

      {intent.mode === 'claim' ? (
        <HandleField
          id="handle-sheet-field"
          label="Handle"
          value={field.value}
          onChange={field.setValue}
          verdict={field.verdict}
          autoFocus
          helper="3 to 30 letters, numbers and hyphens. A handle can’t be renamed; you can retire it and claim another."
        />
      ) : (
        <p className="m-0 text-[15px]">
          <HandleAddress handle={intent.row.handle} />
        </p>
      )}

      {outOfChanges && pointRow ? (
        <>
          <div className="mb-1.5 mt-6 text-[13px] font-bold text-ink">Opens</div>
          <FixedPage row={pointRow} state={page} />
          <p className="mt-6 text-[13.5px] text-ink-2">{nextChangeSentence(pointRow.nextChangeOn)}</p>
        </>
      ) : (
        <>
          <div className="mt-6 text-[13px] font-bold text-ink">Opens</div>
          <ul className="mt-1.5 grid gap-0.5">
            {live.map((target) => (
              <TargetOption
                key={target.item.seedLocalId || target.item.seedUid}
                target={target}
                checked={sameUid(chosenUid, target.item.seedUid)}
                onChoose={setChosenUid}
              />
            ))}
          </ul>
          {notYet.length ? (
            <>
              <div className="mt-4 text-[12px] font-semibold text-ink-3">Not on the host yet</div>
              <ul className="mt-1 grid gap-0.5">
                {notYet.map((target) => (
                  <TargetOption
                    key={target.item.seedLocalId || target.item.seedUid}
                    target={target}
                    checked={false}
                    onChoose={() => {}}
                  />
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}

      <div className="mt-auto border-t border-rule pt-4">
        {refusal ? (
          <p role="alert" className="mb-3 text-[12.5px] text-ink">
            {refusal}
          </p>
        ) : null}
        {pointRow && spendsChange ? (
          <p className="mb-3 mt-0 text-[12.5px] text-ink-3">{changesLine(pointRow)}</p>
        ) : null}
        <div className="flex items-center gap-4">
          {outOfChanges ? null : (
            <Button type="button" size="verb" disabled={!ready} onClick={() => void submit()}>
              {verb}
            </Button>
          )}
          <button type="button" onClick={onClose} className={cn(underlineActionClass, 'text-[12.5px] no-underline hover:underline')}>
            Cancel
          </button>
        </div>
        {outOfChanges ? null : <p className="mt-3 text-[12.5px] text-ink-3">{footer}</p>}
        {premiumOffer ? (
          <p className="mt-1.5 text-[12.5px] text-ink-3">
            Premium includes one handle.{' '}
            <Link to={settingsPath('premium')} className={cn(underlineActionClass, 'font-bold text-ink')}>
              See Premium
            </Link>
          </p>
        ) : null}
        {retirable ? (
          <p className="mt-1.5 text-[12.5px] text-ink-3">
            <InlineAction onClick={() => onRetire(intent.row)}>Retire @{intent.row.handle}</InlineAction> if you no
            longer want it.
          </p>
        ) : null}
      </div>
    </div>
  )
}

/** Each handle and page it's opened for starts the sheet again. */
const sheetKey = (intent: HandleSheetIntent) =>
  intent.mode === 'point' ? `point:${intent.row.handle}` : `claim:${intent.handle ?? ''}:${intent.seedUid ?? ''}`

/** The claim and point sheet on 0202's frame. Pass null to close it. */
export const HandleSheet: FC<{
  intent: HandleSheetIntent | null
  handles: HandlesData
  onClose: () => void
  /** The point sheet offers Retire, which only Settings › Handles performs (0285). */
  onRetire?: (row: HandleRow) => void
}> = ({ intent, handles, onClose, onRetire }) => {
  const sheet = useSheetPresence(intent)
  const titleId = useId()
  if (!sheet.shown) return null
  return (
    <ItemSheetFrame closing={sheet.closing} onClosed={sheet.onClosed} onClose={onClose} labelledBy={titleId}>
      <HandleSheetBody
        key={sheetKey(sheet.shown)}
        titleId={titleId}
        intent={sheet.shown}
        handles={handles}
        onClose={onClose}
        onRetire={onRetire}
      />
    </ItemSheetFrame>
  )
}
