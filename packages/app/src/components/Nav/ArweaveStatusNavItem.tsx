import { FC } from 'react'
import { cn } from '~/lib/utils'
import { useArweaveGatewayStatus } from '~/hooks/useArweaveGatewayStatus'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/tooltip'

const ArweaveStatusNavItem: FC = () => {
  const {
    status,
    detail,
    arweaveBaseUrl,
    hyperDetail,
    hyperBaseUrl,
    refresh,
  } = useArweaveGatewayStatus()

  // The status probes the HTTP gateway; Hyper has its own line in the tooltip.
  const label = status === 'reachable' ? 'Arweave · HTTP' : 'Arweave'

  // Status colours (0240); the label and the accessible name still carry the state.
  const dotClass =
    status === 'reachable'
      ? 'bg-ok'
      : status === 'unreachable'
        ? 'bg-fail'
        : 'bg-ink-3 animate-pulse'

  const ariaLabel =
    status === 'checking'
      ? 'Checking Arweave connectivity'
      : status === 'reachable'
        ? `Arweave reachable. ${detail}${hyperDetail ? `. ${hyperDetail}` : ''}`
        : `Arweave unreachable. ${detail}${hyperDetail ? `. ${hyperDetail}` : ''}`

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={() => refresh()}
            className="imprint-chrome group flex w-full items-center gap-x-3 rounded-md px-2 py-2 text-left font-normal text-ink-2 transition-colors hover:bg-wash hover:text-ink"
          />
        }
        aria-label={ariaLabel}
      >
        <span className="flex size-[15px] shrink-0 items-center justify-center" aria-hidden>
          <span className={cn('block h-1.5 w-1.5 rounded-full', dotClass)} />
        </span>
        {label}
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-xs flex-col items-start gap-1 text-left">
        <span className="font-medium text-background">{label}</span>
        <span className="text-pretty text-background/90">{detail}</span>
        {arweaveBaseUrl ? (
          <span className="break-all text-pretty text-background/80">{arweaveBaseUrl}</span>
        ) : null}
        {hyperDetail ? (
          <span className="text-pretty text-background/90">{hyperDetail}</span>
        ) : null}
        {hyperBaseUrl ? (
          <span className="break-all text-pretty text-background/80">{hyperBaseUrl}</span>
        ) : null}
        <span className="text-pretty text-background/70">Click to refresh</span>
      </TooltipContent>
    </Tooltip>
  )
}

export default ArweaveStatusNavItem
