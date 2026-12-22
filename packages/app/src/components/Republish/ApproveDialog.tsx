import { useEffect, useReducer, useRef, useState, type FC } from 'react'
import { Check, CircleX } from 'lucide-react'
import { useActiveAccount } from 'thirdweb/react'
import type { Account } from 'thirdweb/wallets'
import { getPublishPendingDiff } from '@seedprotocol/sdk'
import type { CanonicalHome, SeedRef } from '@permapress/imprint'
import { Button, underlineActionClass } from '~/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { enrollAutomation } from '~/helpers/enrollAutomation'
import { findItem } from '~/helpers/portfolioStore'
import { pendingPublishValueChangeNames } from '~/helpers/publishPendingPropertyValuesDiffer'
import { ensurePublishValueBaseline } from '~/helpers/publishValueBaseline'
import { RepublishRefusal, type ApprovalBatch, type Candidate, type Migration } from '~/helpers/republishApi'
import {
  approvalBody,
  canResend,
  initialSigning,
  pressPlan,
  runTitleStep,
  signingReducer,
  signingVerb,
  type SigningState,
  type SigningStep,
} from '~/helpers/republishSigning'
import { formatTime, homeLine, refusalSentence, signatureUntil } from '~/helpers/republishView'
import { startFeedMapRecordPublish, waitForPublishSeedUid } from '~/helpers/startFeedMapRecordPublish'
import { usePropertyWrite } from '~/hooks/usePropertyWrite'

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** A wallet that refuses the prompt answers with EIP-1193's 4001 or says so in words. */
function isDeclined(e: unknown): boolean {
  const err = e as { code?: unknown; message?: unknown } | null
  if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') return true
  return typeof err?.message === 'string' && /reject|denied|declin|cancel/i.test(err.message)
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  m: Migration
  /** The batch the head read; the confirm shows the list it signs (call 4). */
  batch: ApprovalBatch
  candidates: Candidate[]
  publicationName: string
  publication: SeedRef | null
  home: CanonicalHome
  titleHome: CanonicalHome
  /** The home the title step published for this Re-publish in this visit, if it ran. */
  titlePublished: CanonicalHome | null
  onTitlePublished: (home: CanonicalHome) => void
  /** The wallet whose Re-publish this is; it signs. */
  wallet: string | null
  readApproval: () => Promise<ApprovalBatch>
  /** The batch as it is now, without prompting; null when the session isn't the wallet's. */
  peekApproval: () => Promise<ApprovalBatch | null>
  approve: (body: { expectedCount: number; listHash: string; message: string; signature: string }) => Promise<{
    created: boolean
  }>
  onApproved: () => void
}

/**
 * The one confirm (UX §5, principle 20): many permanent records at once. After the press it is
 * 0242's step list; a decline or a refusal keeps it open with its sentence and the verb back.
 */
const ApproveDialog: FC<Props> = (props) => {
  const { open, onOpenChange, m, candidates, publicationName, publication, home, titleHome, wallet } = props
  const account = useActiveAccount()
  const { token, ensureSession } = useBillingSession()
  const [state, dispatch] = useReducer(signingReducer, props.batch, initialSigning)
  const [showTitles, setShowTitles] = useState(false)
  const [showChanged, setShowChanged] = useState(false)
  const [switchFact, setSwitchFact] = useState<string | null>(null)
  // This press published the title: its step stays in the list, ticked, once the title says so.
  const [titleRan, setTitleRan] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const running = state.step !== 'idle' && state.step !== 'done' && !state.refusal
  // The title publishes once per Re-publish: the tab keeps what it published across reopenings.
  const line = homeLine({ home, titleHome, titlePublished: props.titlePublished, site: m.site, publicationName })
  const needsTitle = line.needsTitle
  const grantFirst = state.batch.blockers.includes('grant_inactive')

  // A newer batch from the head replaces the one shown; the reducer keeps a signature only for
  // the same list, with the message it is over.
  useEffect(() => {
    dispatch({ type: 'batch', batch: props.batch })
  }, [props.batch])

  // The head's batch may be old: its Issued time starts the signature's 30 minutes. Read it again
  // as the confirm opens.
  const peekApproval = props.peekApproval
  useEffect(() => {
    let alive = true
    peekApproval()
      .then((next) => alive && next && dispatch({ type: 'batch', batch: next }))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [peekApproval])

  // The verb turns from Check and approve to Sign and approve when the signature's 30 minutes end.
  useEffect(() => {
    if (!state.signature) return
    const t = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(t)
  }, [state.signature])

  const titleWrite = usePropertyWrite({
    modelName: 'Publication',
    propertyName: 'canonicalHome',
    seedLocalId: '',
    seedUid: publication?.seedUid,
  })

  const byId = new Map(candidates.map((c) => [c.id, c]))
  const titles = state.batch.candidateIds.map((id) => byId.get(id)?.title || byId.get(id)?.url || `Post ${id}`)
  const n = state.changed?.count ?? state.batch.count

  const publishTitle = async (activeAccount: Account) => {
    if (!publication) throw new Error(`Couldn’t find ${publicationName} to publish it.`)
    const item = await findItem('Publication', publication.seedUid)
    if (!item) throw new Error(`Couldn’t load ${publicationName}.`)
    const seedLocalId = (item as { seedLocalId: string }).seedLocalId
    await runTitleStep(publicationName, {
      // As the title's page counts its unpublished changes (usePublishPendingDiff).
      otherEdits: async () => {
        const diff = await getPublishPendingDiff({ seedLocalId, seedUid: publication.seedUid })
        const baseline = ensurePublishValueBaseline(
          seedLocalId || publication.seedUid,
          diff.lastPublishedVersionUid,
          diff.pendingProperties,
        )
        return pendingPublishValueChangeNames(diff.pendingProperties, baseline?.values)
      },
      save: () => titleWrite.saved(home),
      publish: async () => {
        const started = await startFeedMapRecordPublish({
          item: item as never,
          activeAccount,
          getAddressForPublish: async () => activeAccount.address,
        })
        if (started.outcome === 'error') throw new Error(started.message)
        await waitForPublishSeedUid({
          publish: started.publish,
          seedLocalId,
          name: publicationName,
          getSeedUid: () => publication.seedUid,
        })
      },
    })
  }

  // Each run of the steps reads the state it starts from; a ref keeps the latest for the awaits.
  const stateRef = useRef<SigningState>(state)
  stateRef.current = state

  const press = async () => {
    setSwitchFact(null)
    const plan = pressPlan(stateRef.current, {
      now: new Date(),
      needsTitle,
      connected: account?.address,
      wallet,
    })
    if (plan.kind === 'switch' || !account) {
      setSwitchFact(plan.kind === 'switch' ? plan.sentence : null)
      return
    }
    setTitleRan(plan.kind === 'title')
    dispatch({ type: 'pressed', needsTitle: plan.kind === 'title', resend: plan.kind === 'resend' })
    try {
      const session = token ?? (await ensureSession())
      if (!session) throw new Error('Sign in under Premium first.')
      if (grantFirst) await enrollAutomation(session)
      if (plan.kind === 'title') {
        await publishTitle(account)
        props.onTitlePublished(home)
        dispatch({ type: 'title-published' })
      }
      const current = stateRef.current
      // A resend sends the kept signature with the message it is over (never a newer read's).
      let body = plan.kind === 'resend' ? approvalBody(current) : null
      if (!body) {
        let batch = current.batch
        // A fresh list after a refusal: sign the batch the server builds now.
        if (current.changed || current.refusal?.code === 'signature_expired') {
          batch = await props.readApproval()
          dispatch({ type: 'batch', batch })
        }
        let signature: string
        try {
          signature = await account.signMessage({ message: batch.message })
        } catch (e) {
          if (isDeclined(e)) {
            dispatch({ type: 'declined' })
            return
          }
          throw e
        }
        dispatch({ type: 'signed', signature, message: batch.message, issuedAt: batch.issuedAt })
        body = { expectedCount: batch.count, listHash: batch.listHash, message: batch.message, signature }
      }
      const res = await props.approve(body)
      dispatch({ type: 'approved', created: res.created })
      props.onApproved()
    } catch (e) {
      if (e instanceof RepublishRefusal) dispatch({ type: 'refused', error: e, candidates })
      else dispatch({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    }
  }

  const homeShort = home === 'source' ? `${m.site} stays home.` : `${publicationName} is home.`

  const STEPS: { key: SigningStep; name: string; detail?: string }[] = [
    ...(needsTitle || titleRan
      ? [{ key: 'title' as const, name: `Publishing ${publicationName}`, detail: `${homeShort} Your wallet asks.` }]
      : []),
    { key: 'sign', name: 'Signing the list', detail: 'Your wallet asks you to sign.' },
    { key: 'check', name: 'Checking the link' },
    { key: 'approve', name: `Approving ${plural(n, 'post')}` },
  ]
  const at = STEPS.findIndex((s) => s.key === state.step)
  const showSteps = state.step !== 'idle' && state.step !== 'done'
  const refusalLine = state.refusal
    ? refusalSentence(state.refusal, m, { batch: state.batch, wallet: wallet ?? undefined })
    : null
  const verb = grantFirst && !state.refusal ? 'Set up and publish' : signingVerb(state, now)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && running) return
        onOpenChange(next)
      }}
    >
      <DialogContent aria-describedby={undefined} aria-busy={running}>
        <DialogTitle>
          {showSteps ? `Publishing ${plural(n, 'post')} to ${publicationName}` : `Publish ${plural(n, 'post')} to ${publicationName}?`}
        </DialogTitle>

        {showSteps ? (
          <ol className="m-0 mt-3 flex list-none flex-col gap-2 bg-wash p-0 px-3.5 py-3" aria-label="Steps" aria-live="polite">
            {STEPS.map((s, i) => {
              const done = i < at
              const failed = Boolean(state.refusal) && i === at
              const now_ = !state.refusal && i === at
              return (
                <li
                  key={s.key}
                  className={
                    failed || now_
                      ? 'flex items-baseline gap-2.5 text-[13.5px] font-bold text-ink'
                      : done
                        ? 'flex items-baseline gap-2.5 text-[13.5px] text-ink-2'
                        : 'flex items-baseline gap-2.5 text-[13.5px] text-ink-3'
                  }
                  aria-current={now_ || failed ? 'step' : undefined}
                >
                  <span className="inline-flex size-3.5 shrink-0 items-center justify-center self-center" aria-hidden>
                    {failed ? (
                      <CircleX className="size-3.5 text-fail" />
                    ) : done ? (
                      <Check className="size-3.5 text-ink" strokeWidth={3} />
                    ) : now_ ? (
                      <span className="size-3 animate-spin rounded-full border-2 border-rule border-t-ink motion-reduce:animate-none" />
                    ) : (
                      <span className="size-3 rounded-full border border-field" />
                    )}
                  </span>
                  {s.name}
                  {now_ && s.detail ? <span className="ml-auto text-[12.5px] font-normal text-ink-3">{s.detail}</span> : null}
                </li>
              )
            })}
          </ol>
        ) : (
          <>
            <p className="mt-3 text-[13.5px] leading-snug text-ink-2">
              Each becomes its own public, permanent record on {publicationName}, dated as {m.site} dates it. They
              publish one at a time on PermaPress’s server, after any new posts from your feeds, so you can close the
              app. Each is read and shaped by this Auto-publish’s map when its turn comes.
            </p>
            <button type="button" className={`mt-3 ${underlineActionClass}`} onClick={() => setShowTitles((v) => !v)}>
              {showTitles ? 'Hide the titles' : `Show the ${plural(state.batch.count, 'title')}`}
            </button>
            {showTitles ? (
              <ul className="mt-2 max-h-56 list-none overflow-y-auto p-0 text-[13px] text-ink">
                {titles.map((t, i) => (
                  <li key={state.batch.candidateIds[i]} className="truncate border-b border-rule py-1">
                    {t}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-3 flex flex-col gap-1 text-[12.5px] leading-snug text-ink-3">
              {state.batch.standInNames.length ? (
                <p className="m-0">
                  {plural(state.batch.standInNames.length, 'new name')} publish as stand-ins first:{' '}
                  {state.batch.standInNames.join(', ')}.
                </p>
              ) : null}
              <p className="m-0">{line.sentence}</p>
              <p className="m-0">PermaPress checks the link on {m.site} again now.</p>
            </div>
          </>
        )}

        {refusalLine ? (
          <p className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" role="alert">
            {refusalLine}
          </p>
        ) : null}
        {state.changed && (state.changed.added.length || state.changed.removed.length) ? (
          <div className="mt-2 text-[12.5px] text-ink-3">
            <button type="button" className={underlineActionClass} onClick={() => setShowChanged((v) => !v)}>
              {showChanged ? 'Hide what changed' : 'Show what changed'}
            </button>
            {showChanged ? (
              <ul className="mt-1 list-none p-0">
                {state.changed.added.length ? (
                  <li>
                    {state.changed.added.length} added: {state.changed.added.map((c) => `“${c.title || c.url}”`).join(', ')}
                  </li>
                ) : null}
                {state.changed.removed.length ? (
                  <li>
                    {state.changed.removed.length} removed:{' '}
                    {state.changed.removed.map((c) => `“${c.title || c.url}”`).join(', ')}
                  </li>
                ) : null}
              </ul>
            ) : null}
          </div>
        ) : null}
        {state.note ? (
          <p className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" role="alert">
            {state.note}
          </p>
        ) : null}
        {switchFact ? (
          <p className="mt-3 text-[13.5px] font-semibold leading-snug text-ink" role="alert">
            {switchFact}
          </p>
        ) : null}

        {!running ? (
          <p className="mt-4 text-right text-[12.5px] text-ink-3">
            {state.signature && canResend(state, now)
              ? `Your signature works until ${formatTime(signatureUntil(state.issuedAt).toISOString())}. After that you’ll sign again.`
              : 'Your wallet will ask you to sign this list. Signing costs nothing; it is your approval.'}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          {!running ? (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" size="verb" onClick={() => void press()}>
                {verb}
              </Button>
            </>
          ) : (
            <Button type="button" size="verb" disabled aria-busy="true" className="disabled:opacity-100">
              Publishing…
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ApproveDialog
