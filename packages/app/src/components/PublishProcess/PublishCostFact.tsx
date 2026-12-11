import { useEffect, useRef, useState, type FC } from 'react'
import type { PublishCostEstimate } from '@seedprotocol/publish'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import {
  arweaveUsd,
  evmUsd,
  formatPublishCostUsd,
  formatUploadBytes,
  isCoveredLeg,
  isPublishCovered,
  publishCostAriaLabel,
  publishCostFactLabel,
  publishCostPanelFoot,
  publishCostPanelHeading,
} from '~/helpers/publishCost'
import { cn } from '~/lib/utils'

type Props = {
  estimate: PublishCostEstimate
  isStale?: boolean
}

const LegAmount: FC<{ usd: number; userPays: boolean }> = ({ usd, userPays }) => {
  const covered = isCoveredLeg(userPays, usd)
  return (
    <span className="font-semibold tabular-nums text-ink-2">
      {formatPublishCostUsd(usd)}
      {covered ? <span className="ml-1.5 font-semibold text-ink-3">Covered</span> : null}
    </span>
  )
}

const PublishCostFact: FC<Props> = ({ estimate, isStale = false }) => {
  const label = publishCostFactLabel(estimate)
  const covered = isPublishCovered(estimate)
  const [fading, setFading] = useState(false)
  const prevLabel = useRef(label)

  useEffect(() => {
    if (prevLabel.current === label) return
    prevLabel.current = label
    if (isStale) return
    setFading(true)
    const id = window.setTimeout(() => setFading(false), 350)
    return () => window.clearTimeout(id)
  }, [label, isStale])

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'rounded-sm px-1 py-1.5 text-right text-[12.5px] font-semibold tracking-tight text-ink-3',
            'hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
            'motion-safe:transition-opacity motion-safe:duration-300',
            covered ? '' : 'min-w-[4.6ch] tabular-nums',
            fading && 'opacity-40',
          )}
          aria-label={publishCostAriaLabel(estimate)}
          aria-live="off"
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[248px] rounded-none border-rule bg-paper p-4 text-ink shadow-none"
      >
        <h3 className="m-0 text-[14.5px] font-bold tracking-tight text-ink">
          {publishCostPanelHeading(estimate)}
        </h3>
        {estimate.arweave && (
          <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t-0 pt-0 text-[12.5px]">
            <span>
              Storage
              <span className="ml-1.5 text-ink-3">{formatUploadBytes(estimate.arweave.bytes)}</span>
            </span>
            <LegAmount usd={arweaveUsd(estimate)} userPays={estimate.arweave.userPays} />
          </div>
        )}
        <div className="mt-0 flex items-baseline justify-between gap-3 border-t border-rule py-1.5 text-[12.5px]">
          <span>Record</span>
          <LegAmount usd={evmUsd(estimate)} userPays={estimate.evm.userPays} />
        </div>
        <p className="mb-0 mt-2.5 text-xs leading-snug text-ink-3">
          {publishCostPanelFoot({ estimate, isStale })}
        </p>
      </PopoverContent>
    </Popover>
  )
}

export default PublishCostFact
