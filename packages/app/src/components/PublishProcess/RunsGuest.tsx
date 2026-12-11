import { FC } from 'react'
import { Link } from 'react-router'
import { X } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet'
import PublishHistoryForSeed from './PublishHistoryForSeed'
import PublishRunInspector from './PublishRunInspector'
import { usePublishRun } from './usePublishRun'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  seedLocalId: string
  kicker?: string
  title?: string
}

/**
 * Runs history as a named guest. Not the publish home (0097, 0077). The head mounts it on every edit
 * page; its run hooks mount with the sheet's content, so only while it is open.
 */
const RunsGuest: FC<Props> = ({
  open,
  onOpenChange,
  seedLocalId,
  kicker = 'Run',
  title,
}) => {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-screen max-w-md overflow-hidden p-0 shadow-none"
      >
        <div className="flex h-full flex-col bg-paper">
          <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-5 sm:px-6">
            <SheetTitle className="text-base font-semibold leading-6 text-ink">Runs</SheetTitle>
            <button
              type="button"
              className="relative rounded-md text-ink-3 hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              onClick={() => onOpenChange(false)}
            >
              <span className="absolute -inset-2.5" />
              <span className="sr-only">Close</span>
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 sm:px-6">
            <p className="mt-4">
              <Link
                to="/activity"
                className="text-sm font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
              >
                View all runs
              </Link>
            </p>
            <RunsBody seedLocalId={seedLocalId} kicker={kicker} title={title} onClose={() => onOpenChange(false)} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

const RunsBody: FC<{ seedLocalId: string; kicker: string; title?: string; onClose: () => void }> = ({
  seedLocalId,
  kicker,
  title,
  onClose,
}) => {
  const run = usePublishRun(seedLocalId)
  return (
    <>
      {run.showCurrent && (
        <div className="mt-6">
          <PublishRunInspector
            seedLocalId={seedLocalId}
            run={run}
            kicker={kicker}
            title={title}
            onClose={onClose}
            className="w-full max-w-none shadow-none"
          />
        </div>
      )}
      {!!seedLocalId && <PublishHistoryForSeed seedLocalId={seedLocalId} run={run} />}
    </>
  )
}

export default RunsGuest
