import { useEffect, useId, useState, type FC } from 'react'
import { Link } from 'react-router'
import { ItemSheetFrame, SheetHeader, useSheetPresence } from '~/components/Portfolio/PortfolioItemSheet'
import { Button, underlineActionClass } from '~/components/ui/button'
import {
  buyHandle,
  claimHandle,
  isRefusal,
  pointHandle,
  undoClaim,
  type HandleRow,
  type HandleSchema,
} from '~/helpers/handlesApi'
import { HANDLE_PRICE, SCHEMA_KIND, changesLine, nextChangeSentence, nextClaim, pageLabel } from '~/helpers/handles'
import { billingSettingsUrl, openStripeUrl } from '~/helpers/billingUrls'
import { settingsPath } from '~/pages/settingsTabs'
import { undoAfterToast } from '~/helpers/toast'
import { cn } from '~/lib/utils'
import { HandleAddress, HandleField, InlineAction, TargetMark, useHandleCheck, useTargetFacts } from './parts'
import { useHandleTargets, type HandleTarget, type HandlesData } from './useHandles'

/** What the sheet is for: claiming (from Settings, the check field or a page head), or pointing. */
export type HandleSheetIntent =
  | { mode: 'claim'; handle?: string; seedUid?: string }
  | { mode: 'point'; row: HandleRow }

type Chosen = { seedUid: string; schema: HandleSchema; label: string }

const sameUid = (a: string | undefined | null, b: string | undefined | null) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase()

/** Whether the page with this uid is on the host, among the wallet's pages. */
const findLive = (targets: HandleTarget[], seedUid: string) =>
  targets.some((t) => t.live && sameUid(t.item.seedUid as string | undefined, seedUid))

const TargetOption: FC<{
  target: HandleTarget
  checked: boolean
  onChoose: (chosen: Chosen) => void
  /** Choose this row as soon as its name is known: the page the sheet was opened from. */
  preselect: boolean
}> = ({ target, checked, onChoose, preselect }) => {
  const { name, address } = useTargetFacts(target)
  const id = useId()
  const seedUid = target.item.seedUid as string | undefined
  const chosen = seedUid ? { seedUid, schema: target.schema, label: pageLabel(target.schema, name) } : null
  useEffect(() => {
    if (preselect && chosen && target.live) onChoose(chosen)
    // Once, when the page the sheet opened from first has its name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselect, name])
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
          onChange={() => chosen && onChoose(chosen)}
          className="size-4 shrink-0 accent-ink"
        />
        <TargetMark schema={target.schema} name={name} seedUid={seedUid} muted={!target.live} />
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

const HandleSheetBody: FC<{
  titleId: string
  intent: HandleSheetIntent
  handles: HandlesData
  onClose: () => void
  onRetire?: (row: HandleRow) => void
}> = ({ titleId, intent, handles, onClose, onRetire }) => {
  const { token, list, standing, refresh } = handles
  const { targets, loaded } = useHandleTargets()
  const field = useHandleCheck(token, list, intent.mode === 'claim' ? (intent.handle ?? '') : '')
  const current = intent.mode === 'point' ? intent.row.seedUid : null
  const [chosen, setChosen] = useState<Chosen | null>(null)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  const live = targets.filter((t) => t.live)
  const notYet = targets.filter((t) => !t.live)
  const preselectUid = intent.mode === 'claim' ? intent.seedUid : intent.row.seedUid
  const handle = intent.mode === 'claim' ? field.value : intent.row.handle
  // The included claim while Premium has it, else one bought in Checkout (0303).
  const claimKind = standing && list ? nextClaim(standing, list) : 'none'
  const canClaim = claimKind !== 'none'
  // Moving away from a page that left the host is free; otherwise three changes a year (0303).
  const pointRow = intent.mode === 'point' ? intent.row : null
  const currentGone = !!pointRow && loaded && !findLive(targets, pointRow.seedUid)
  const outOfChanges = !!pointRow && pointRow.changesLeft === 0 && !currentGone

  const ready =
    !!token &&
    !!chosen &&
    !busy &&
    (intent.mode === 'claim'
      ? field.verdict.kind === 'available' && canClaim
      : !outOfChanges && !sameUid(chosen.seedUid, current))

  /** Stripe Checkout for the handle; nothing holds it while the author pays (0303). */
  const buy = async (tok: string, picked: Chosen) => {
    const back = { handle, seedUid: picked.seedUid }
    const result = await buyHandle(
      tok,
      handle,
      picked.seedUid,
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
    setBusy(true)
    setRefusal(null)
    try {
      if (intent.mode === 'claim' && claimKind === 'buy') {
        await buy(token, chosen)
        return
      }
      const result =
        intent.mode === 'claim'
          ? await claimHandle(token, handle, chosen.seedUid)
          : await pointHandle(token, handle, chosen.seedUid)
      if (isRefusal(result)) {
        setRefusal(result.reason)
        return
      }
      await refresh()
      onClose()
      if (intent.mode === 'claim') {
        undoAfterToast({
          text: `@${handle} now opens ${chosen.label}.`,
          undo: async () => {
            const undone = await undoClaim(token, handle)
            await refresh()
            if (isRefusal(undone)) throw new Error(undone.reason)
          },
          undoFailed: `Couldn’t undo. @${handle} still opens ${chosen.label}.`,
        })
      } else {
        const before = intent.row.seedUid
        undoAfterToast({
          text: `@${handle} now opens ${chosen.label}. Readers see it within a minute.`,
          undo: async () => {
            const back = await pointHandle(token, handle, before)
            await refresh()
            if (isRefusal(back)) throw new Error(back.reason)
          },
          undoFailed: `Couldn’t undo. @${handle} still opens ${chosen.label}.`,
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

  const VERBS = {
    included: 'Claim',
    buy: `Claim for ${HANDLE_PRICE}`,
    none: 'Claim',
  }
  const FOOTERS = {
    included: 'Included with your Premium.',
    buy: 'Opens Stripe Checkout. You pay once and the handle is yours for good. We don’t hold it while you pay: if someone claims it first, you’re refunded and choose another.',
    none: 'Handles can’t be bought here just now.',
  }
  const verb = intent.mode === 'claim' ? VERBS[claimKind] : 'Point here'
  const footer =
    intent.mode === 'claim'
      ? FOOTERS[claimKind]
      : 'Readers see the change within a minute. Both addresses keep working.'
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
        <p className="mt-6 text-[13.5px] text-ink-2">{nextChangeSentence(pointRow.nextChangeOn)}</p>
      ) : (
        <>
          <div className="mt-6 text-[13px] font-bold text-ink">Opens</div>
          <ul className="mt-1.5 grid gap-0.5">
            {live.map((target) => (
              <TargetOption
                key={target.item.seedLocalId || target.item.seedUid}
                target={target}
                checked={sameUid(chosen?.seedUid, target.item.seedUid)}
                onChoose={setChosen}
                preselect={sameUid(preselectUid, target.item.seedUid)}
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
                    preselect={false}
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
        {pointRow && !outOfChanges && !currentGone ? (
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
  const open = !!intent
  useEffect(() => {
    const root = document.documentElement
    if (open) root.dataset.itemSheet = 'open'
    else delete root.dataset.itemSheet
    return () => {
      delete root.dataset.itemSheet
    }
  }, [open])
  if (!sheet.shown) return null
  return (
    <ItemSheetFrame closing={sheet.closing} onClosed={sheet.onClosed} onClose={onClose} labelledBy={titleId}>
      <HandleSheetBody
        key={sheet.shown.mode === 'point' ? `point:${sheet.shown.row.handle}` : 'claim'}
        titleId={titleId}
        intent={sheet.shown}
        handles={handles}
        onClose={onClose}
        onRetire={onRetire}
      />
    </ItemSheetFrame>
  )
}
