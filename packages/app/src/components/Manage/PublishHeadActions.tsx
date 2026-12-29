import { FC, ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Clock, EllipsisVerticalIcon, Eye, EyeOff, Plus, TrashIcon } from 'lucide-react'
import type { IItem } from '@seedprotocol/sdk'
import {
  usePublishCostEstimate,
  type PublishCostEstimate,
  type PublishMode,
} from '@seedprotocol/publish'
import {
  estimateHostPublishCost,
  repriceHostPublishCost,
} from '~/helpers/publishMarketRates'
import { Button } from '~/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '~/components/ui/popover'
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import OpenEasAttestationMenuItem from '~/components/Seed/OpenEasAttestationMenuItem'
import NewVersionConfirmDialog from '~/components/PublishProcess/NewVersionConfirmDialog'
import PublishUploadDialog from '~/components/PublishProcess/PublishUploadDialog'
import PublishCostFact from '~/components/PublishProcess/PublishCostFact'
import PublishRunControl, { SHEET_BELOW_WIDTH, usePreferSheet } from '~/components/PublishProcess/PublishRunControl'
import RunsGuest from '~/components/PublishProcess/RunsGuest'
import PreviewGuest from '~/components/Preview/PreviewGuest'
import FirstTimeNote from '~/components/Start/FirstTimeNote'
import { startStore } from '~/helpers/gettingStarted'
import {
  publishCostFactLabel,
  publishUploadGate,
  readHidePublishEstimate,
  shouldShowPublishCost,
  snapshotPublishCost,
  writeHidePublishEstimate,
  type UploadEstimate,
} from '~/helpers/publishCost'
import { rememberPublishCost } from '~/helpers/publishCostRunSnapshot'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { useRunHold } from '~/hooks/useRunHold'
import { cn } from '~/lib/utils'

type UploadChoice = { confirmUpload?: boolean }

type TrashAction = {
  onMoveToTrash: () => void
  subtitle: string
}

/** What the Preview guest shows (0179, 0188). The page is typeset by the caller. */
export type PreviewSpec = {
  backLabel: string
  title: string
  fact: ReactNode
  note?: string
  frameTitle: string
  page: ReactNode
}

type Props = {
  item?: IItem<any> | null
  /** Items Publish runs before `item`, counted in the estimate (a portfolio's edited children, 0205). */
  publishedFirst?: IItem<any>[]
  seedLocalId: string
  seedUid?: string
  kicker: string
  title?: string
  canPublish: boolean
  publishDisabled: boolean
  showPublishPill: boolean
  /** Publish will show once a check finishes; it is drawn disabled in its slot until then (0213). */
  publishPending?: boolean
  publishButtonBusy: boolean
  /** Preflight before the machine is active. */
  isStarting?: boolean
  hasPublishedAnchor: boolean
  onPublish: (upload?: UploadChoice) => void
  onNewVersion: (upload?: UploadChoice) => void
  /** Opens the Details guest: the post editor's (0098) and portfolio manage's (0208). */
  onDetails?: () => void
  /** Draws Details disabled until the item it opens has loaded (0213). */
  detailsDisabled?: boolean
  /** The live page (0182). Absent, not disabled, when there is no page or no host. */
  viewPageUrl?: string | null
  /** Offers Preview, first in the slot, and ⌘⇧P (0188). */
  preview?: PreviewSpec
  trash?: TrashAction
  /**
   * A question Publish asks before it runs: who wrote a post that names nobody (0249). When
   * `needed`, Publish (in the head and in Preview) opens it instead of running; it runs Publish itself
   * with `runPublish`, which keeps the author's answer about a large upload.
   */
  publishAsk?: { needed: boolean; render: (close: () => void, runPublish: () => void) => ReactNode }
  className?: string
}

/** The last estimate each record had, by `seedLocalId:publishMode`, for this session. */
const lastEstimates = new Map<string, PublishCostEstimate>()

/**
 * Head action slot: optional Preview and Details, estimate, Publish (or the run chip), More (0097,
 * 0098, 0129, 0188). More is a menu. Preview, Details and Runs are named guests.
 */
const PublishHeadActions: FC<Props> = ({
  item,
  publishedFirst,
  seedLocalId,
  seedUid,
  kicker,
  title,
  canPublish,
  publishDisabled,
  showPublishPill,
  publishPending = false,
  publishButtonBusy,
  isStarting = false,
  hasPublishedAnchor,
  onPublish,
  onNewVersion,
  onDetails,
  detailsDisabled = false,
  viewPageUrl,
  preview,
  trash,
  publishAsk,
  className,
}) => {
  const trashHold = useRunHold(seedLocalId)
  const [runsOpen, setRunsOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const preferSheet = usePreferSheet(SHEET_BELOW_WIDTH)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [newVersionOpen, setNewVersionOpen] = useState(false)
  // Held with its estimate: closing New version switches the estimate back to a patch.
  const [uploadAsk, setUploadAsk] = useState<{
    upload: UploadEstimate
    run: (choice: UploadChoice) => void
  } | null>(null)
  const askUpload = useRef<UploadChoice | undefined>(undefined)
  const [hideEstimate, setHideEstimate] = useState(readHidePublishEstimate)

  const publishMode: PublishMode = newVersionOpen ? 'new_version' : 'patch'
  // The estimate watcher keeps the function it started with; it reads the children from here.
  const publishedFirstRef = useRef(publishedFirst)
  publishedFirstRef.current = publishedFirst
  const estimateFn = useCallback(
    (target: IItem<any>) =>
      estimateHostPublishCost(target, { publishMode, publishedFirst: publishedFirstRef.current }),
    [publishMode],
  )
  const repriceFn = useCallback(
    (prev: PublishCostEstimate) => repriceHostPublishCost(prev),
    [],
  )
  // No estimate while a run is going: the cost is hidden then (principle 68), and each estimate
  // builds the item's uploads, whole files included, while the run is building its own.
  const {
    estimate: liveEstimate,
    isStale: liveStale,
    error: estimateError,
    refresh: refreshEstimate,
  } = usePublishCostEstimate(
    publishButtonBusy ? null : item,
    {
      publishMode,
      estimate: estimateFn,
      reprice: repriceFn,
    },
  )
  // The watcher re-estimates when `item` changes, not its children.
  const publishedFirstKey = (publishedFirst ?? []).map((i) => i.seedLocalId).join(',')
  const lastPublishedFirstKey = useRef(publishedFirstKey)
  useEffect(() => {
    if (lastPublishedFirstKey.current === publishedFirstKey) return
    lastPublishedFirstKey.current = publishedFirstKey
    refreshEstimate()
  }, [publishedFirstKey, refreshEstimate])

  // Seed carries the last estimate to a watcher for a new Item of the same record (0.7.10), but not
  // across a remount (reopening the editor) or a run, when `item` goes null and the hook forgets it.
  // Until the new watcher has an estimate, the last cost this record had is shown as stale, so the box
  // beside Publish is only empty on a record's first estimate (0213). A failed estimate shows no
  // cost: an old number is not what this Publish costs.
  const estimateKey = seedLocalId ? `${seedLocalId}:${publishMode}` : ''
  useEffect(() => {
    if (estimateKey && liveEstimate) lastEstimates.set(estimateKey, liveEstimate)
  }, [estimateKey, liveEstimate])
  const remembered =
    !liveEstimate && !estimateError && estimateKey ? (lastEstimates.get(estimateKey) ?? null) : null
  const estimate = liveEstimate ?? remembered
  const isStale = liveStale || remembered != null

  const showCost = shouldShowPublishCost({
    estimate,
    hidden: hideEstimate,
    showPublishPill,
    publishButtonBusy,
  })
  // While the estimate is worked out, its box beside Publish is held (0213). Not once it has
  // failed: a box held for a cost that isn't coming is a hole between the buttons.
  const holdEstimate =
    !estimate &&
    !estimateError &&
    !hideEstimate &&
    !publishButtonBusy &&
    (showPublishPill || publishPending)

  // Called as the run starts, after any question. The run keeps what this Publish costs, never a
  // remembered stale one or the last run's.
  const remember = (quoted: PublishCostEstimate | null) =>
    rememberPublishCost(seedLocalId, quoted ? snapshotPublishCost(quoted) : null)

  const hasPreview = preview != null
  useEffect(() => {
    if (!hasPreview) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault()
        setPreviewOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasPreview])

  const publishButton = (onPress: () => void, describedBy?: string) => (
    <Button
      type="button"
      size="verb"
      aria-describedby={describedBy}
      onClick={() => {
        // The act itself answers the first-time note (0194).
        startStore.seeNote('publish')
        onPress()
      }}
      disabled={publishDisabled}
      title={publishDisabled && hasPublishedAnchor ? 'No pending edits to publish' : undefined}
    >
      Publish
    </Button>
  )

  /** Asks about a large upload first (Seed refuses it unasked), then runs `run`. */
  const afterUploadAnswer = (run: (choice: UploadChoice) => void) => {
    const upload = estimate?.upload
    if (upload && publishUploadGate(upload, !!publishedFirst?.length) !== 'none') {
      setUploadAsk({ upload, run })
    } else {
      run({})
    }
  }
  const requestPublish = () =>
    afterUploadAnswer((choice) => {
      if (publishAsk?.needed) {
        askUpload.current = choice
        setAskOpen(true)
      } else {
        remember(liveEstimate)
        onPublish(choice)
      }
    })
  const runAskedPublish = () => {
    remember(liveEstimate)
    onPublish(askUpload.current)
  }
  const closeAsk = () => setAskOpen(false)

  // The question opens from the pill: a popover under it, or a bottom sheet on a narrow screen.
  const withAsk = (pill: ReactNode) =>
    !publishAsk ? (
      pill
    ) : preferSheet ? (
      <>
        {pill}
        <Sheet open={askOpen} onOpenChange={setAskOpen}>
          <SheetContent side="bottom" showCloseButton={false} className="max-h-[85vh] overflow-y-auto px-4 pt-5 pb-4">
            <SheetTitle className="sr-only">Publish</SheetTitle>
            {publishAsk.render(closeAsk, runAskedPublish)}
          </SheetContent>
        </Sheet>
      </>
    ) : (
      <Popover open={askOpen} onOpenChange={setAskOpen}>
        <PopoverAnchor asChild>
          <span className="inline-flex">{pill}</span>
        </PopoverAnchor>
        <PopoverContent
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="w-[23rem] max-w-[calc(100vw-32px)] rounded-none border-rule bg-paper px-[18px] pt-[18px] pb-3 shadow-[0_12px_32px_rgba(15,20,25,0.10)]"
        >
          {publishAsk.render(closeAsk, runAskedPublish)}
        </PopoverContent>
      </Popover>
    )

  // In the guest: the same verb as the head, which closes the guest and starts the run there
  // (0179). With nothing to publish, the live page is the next thing to want (0182).
  const previewAction = publishButtonBusy ? (
    <PublishRunControl seedLocalId={seedLocalId} isStarting={isStarting} kicker={kicker} title={title} />
  ) : showPublishPill && !publishDisabled ? (
    <>
      {showCost && estimate ? <PublishCostFact estimate={estimate} isStale={isStale} /> : null}
      {publishButton(() => {
        setPreviewOpen(false)
        requestPublish()
      })}
    </>
  ) : viewPageUrl ? (
    <button
      type="button"
      onClick={() => void openExternalUrl(viewPageUrl)}
      className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink-2 hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      View page
      <ArrowUpRight className="size-3.5" aria-hidden />
    </button>
  ) : null

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      {preview ? (
        <button
          type="button"
          title="Preview (⌘⇧P)"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink-2 hover:bg-wash hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          onClick={() => setPreviewOpen(true)}
        >
          <Eye className="size-[15px]" aria-hidden />
          Preview
        </button>
      ) : null}
      {onDetails ? (
        <button
          type="button"
          className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink-2 hover:bg-wash hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-default disabled:text-ink-3 disabled:hover:bg-transparent"
          onClick={onDetails}
          disabled={detailsDisabled}
        >
          Details
        </button>
      ) : null}
      {showCost && estimate ? (
        <PublishCostFact estimate={estimate} isStale={isStale} />
      ) : holdEstimate ? (
        <span aria-hidden className="inline-block w-[calc(4.6ch+0.5rem)] text-[12.5px]" />
      ) : null}
      {publishButtonBusy ? (
        <PublishRunControl
          seedLocalId={seedLocalId}
          isStarting={isStarting}
          kicker={kicker}
          title={title}
        />
      ) : showPublishPill ? (
        <FirstTimeNote
          noteKey="publish"
          // The first time something unpublished can be published (0194).
          when={!publishDisabled && !hasPublishedAnchor}
          content={
            <>
              <p>
                <b>Publishing makes this version permanent.</b> It’s stored on Arweave and signed under
                your account, in three steps: Preparing, Uploading, Attesting.
              </p>
              <p>
                {showCost && estimate ? (
                  <>
                    <b className="text-ink">{publishCostFactLabel(estimate)}</b> is what this one costs; click
                    it for the breakdown.{' '}
                  </>
                ) : null}
                Edits you make after publishing become the next version. Unpublish can take the page down
                later, but not the words.
              </p>
            </>
          }
        >
          {(describedBy) => withAsk(publishButton(requestPublish, describedBy))}
        </FirstTimeNote>
      ) : publishPending ? (
        <Button type="button" size="verb" disabled aria-busy>
          Publish
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger
          className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          aria-label="More"
        >
          <EllipsisVerticalIcon className="size-4.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem
            disabled={!hasPublishedAnchor || publishButtonBusy || !canPublish}
            title={
              !hasPublishedAnchor ? 'Publish this draft before starting a new version' : undefined
            }
            onClick={() => setNewVersionOpen(true)}
          >
            <Plus className="mr-3 size-5 text-ink-3" aria-hidden />
            New version
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setRunsOpen(true)}>
            <Clock className="mr-3 size-5 text-ink-3" aria-hidden />
            Runs
          </DropdownMenuItem>
          {viewPageUrl ? (
            <DropdownMenuItem onClick={() => void openExternalUrl(viewPageUrl)}>
              <ArrowUpRight className="mr-3 size-5 text-ink-3" aria-hidden />
              View page
            </DropdownMenuItem>
          ) : null}
          {showPublishPill && !publishButtonBusy ? (
            <DropdownMenuItem
              onClick={() => {
                const next = !hideEstimate
                setHideEstimate(next)
                writeHidePublishEstimate(next)
              }}
            >
              {hideEstimate ? (
                <Eye className="mr-3 size-5 text-ink-3" aria-hidden />
              ) : (
                <EyeOff className="mr-3 size-5 text-ink-3" aria-hidden />
              )}
              {hideEstimate ? 'Show estimate' : 'Hide estimate'}
            </DropdownMenuItem>
          ) : null}
          {seedLocalId ? (
            <OpenEasAttestationMenuItem seedLocalId={seedLocalId} seedUid={seedUid} />
          ) : null}
          {trash ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                // Held, the reason stays legible: only the verb greys out (0262).
                className="items-start data-[disabled]:opacity-100"
                disabled={Boolean(trashHold)}
                onClick={trash.onMoveToTrash}
              >
                <TrashIcon className="mt-0.5 mr-3 size-5" aria-hidden />
                <span className="flex flex-col gap-0.5">
                  <span className={trashHold ? 'text-ink-3' : undefined}>Move to trash</span>
                  <span className="text-[11px] font-normal text-ink-3">{trashHold ?? trash.subtitle}</span>
                </span>
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {preview ? (
        <PreviewGuest
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          backLabel={preview.backLabel}
          title={preview.title}
          fact={preview.fact}
          note={preview.note}
          action={previewAction}
          frameTitle={preview.frameTitle}
        >
          {preview.page}
        </PreviewGuest>
      ) : null}
      <RunsGuest
        open={runsOpen}
        onOpenChange={setRunsOpen}
        seedLocalId={seedLocalId}
        kicker={kicker}
        title={title}
      />
      <NewVersionConfirmDialog
        open={newVersionOpen}
        onOpenChange={setNewVersionOpen}
        estimate={estimate}
        onConfirm={() => {
          // Read at the press: closing this dialog switches the estimate back to a patch.
          const quoted = liveEstimate
          afterUploadAnswer((choice) => {
            remember(quoted)
            onNewVersion(choice)
          })
        }}
      />
      <PublishUploadDialog
        upload={uploadAsk?.upload ?? null}
        publishesSeparately={!!publishedFirst?.length}
        onCancel={() => setUploadAsk(null)}
        onConfirm={() => {
          uploadAsk?.run({ confirmUpload: true })
          setUploadAsk(null)
        }}
      />
    </div>
  )
}

export default PublishHeadActions
