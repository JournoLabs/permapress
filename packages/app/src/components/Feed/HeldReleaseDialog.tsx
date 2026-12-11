import type { FC } from 'react'
import { Button } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'

/** Names an assignment just answered, each with the runs held for it. */
export type HeldReleaseAsk = {
  names: { value: string; items: number }[]
  /** The run whose Assign answered it, when it came from a row. */
  runId: number | null
}

type Props = {
  ask: HeldReleaseAsk | null
  busy: boolean
  onPublishOne: (runId: number) => void
  onPublishAll: (names: string[]) => void
  onNotNow: () => void
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * Assigning a name publishes nothing by itself (0248). This asks: this one, all of them one at
 * a time, or not now. Not now leaves them Held with Try again.
 */
const HeldReleaseDialog: FC<Props> = ({ ask, busy, onPublishOne, onPublishAll, onNotNow }) => {
  const names = ask?.names.map((name) => name.value) ?? []
  const items = ask?.names.reduce((sum, name) => sum + name.items, 0) ?? 0
  const who = joinNames(names)
  const fromRun = ask?.runId ?? null
  return (
    <Dialog open={Boolean(ask)} onOpenChange={(open) => !open && !busy && onNotNow()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>
          {items === 1 ? `Publish the held item by ${who}?` : `Publish the held items by ${who}?`}
        </DialogTitle>
        <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
          {items === 1
            ? `One item in Runs is held for ${who}.`
            : `${items} items in Runs are held for ${who}. They publish one at a time.`}
        </DialogDescription>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={busy}>
              Not now
            </Button>
          </DialogClose>
          {fromRun != null && items > 1 ? (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => onPublishAll(names)}>
                Publish all {items}
              </Button>
              <Button type="button" size="verb" disabled={busy} onClick={() => onPublishOne(fromRun)}>
                Publish this one
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="verb"
              disabled={busy}
              onClick={() => (fromRun != null ? onPublishOne(fromRun) : onPublishAll(names))}
            >
              {items === 1 ? 'Publish it' : `Publish all ${items}`}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default HeldReleaseDialog
