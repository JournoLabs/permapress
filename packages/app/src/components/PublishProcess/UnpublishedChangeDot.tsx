import { FC, useMemo } from 'react'
import type { GetPublishPendingDiffResult } from '@seedprotocol/sdk'
import { formatPropertyLabel } from '~/helpers/formatPropertyLabel'
import {
  normalizeMetadataValueForCompare,
  publishPendingPropertyValuesDiffer,
} from '~/helpers/publishPendingPropertyValuesDiffer'
import { usePublishPendingDiffContextOptional } from '~/contexts/PublishPendingDiffContext'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/tooltip'

const PREVIEW_LEN = 80

function truncateWasValue(value: unknown): string {
  const s = String(value)
  return s.length > PREVIEW_LEN ? `${s.slice(0, PREVIEW_LEN)}…` : s
}

type Props = {
  pendingDiff: GetPublishPendingDiffResult
  pendingDiffLoading: boolean
  /** Primary SDK `propertyName` for this field (e.g. `authors`, `publication`). */
  propertyName: string
  /** Other SDK names that map to the same control (e.g. `publication` / `publicationId`). */
  alternatePropertyNames?: readonly string[]
}

/**
 * Subtle marker when this property’s head metadata differs from the last attested value.
 */
export const UnpublishedChangeDot: FC<Props> = ({
  pendingDiff,
  pendingDiffLoading,
  propertyName,
  alternatePropertyNames,
}) => {
  const publishPendingCtx = usePublishPendingDiffContextOptional()
  const entry = useMemo(() => {
    /** `pendingProperties` is sorted by name; `find` would pick e.g. `authorIdentityIds` before `authors`. */
    const ordered = [propertyName, ...(alternatePropertyNames ?? [])]
    for (const n of ordered) {
      const hit = pendingDiff.pendingProperties.find((p) => p.propertyName === n)
      if (hit) return hit
    }
    return undefined
  }, [pendingDiff.pendingProperties, propertyName, alternatePropertyNames])

  if (pendingDiffLoading || !entry) {
    return null
  }

  const baselineValue = publishPendingCtx?.publishValueBaseline?.values?.[entry.propertyName]
  const valuesDiffer =
    entry.previousPublishedValue != null
      ? publishPendingPropertyValuesDiffer(
          entry.currentValue,
          entry.previousPublishedValue,
          entry.propertyName,
        )
      : baselineValue !== undefined
        ? normalizeMetadataValueForCompare(entry.currentValue, entry.propertyName) !==
          baselineValue
        : publishPendingPropertyValuesDiffer(entry.currentValue, null, entry.propertyName)

  if (!valuesDiffer) {
    return null
  }

  const label = formatPropertyLabel(entry.propertyName)
  const was =
    entry.previousPublishedValue != null
      ? ` Previous attested value: ${truncateWasValue(entry.previousPublishedValue)}.`
      : ''

  const detail = `${label} differs from the last attested value for this field.${was}`.trim()

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="inline-flex shrink-0 cursor-default items-center outline-none" />}
        aria-label={detail}
      >
        <span
          className="block h-1.5 w-1.5 rounded-full bg-ink"
          aria-hidden
        />
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs flex-col items-start gap-1 text-left">
        <span className="font-medium text-background">Local change</span>
        <span className="text-pretty text-background/90">
          This dot means the current value does not match what was last published or attested for this field.
        </span>
        <span className="text-pretty text-background/90">{detail}</span>
      </TooltipContent>
    </Tooltip>
  )
}
