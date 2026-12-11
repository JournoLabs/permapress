import type { FC } from 'react'
import {
  SUPPORT_RUNNING_FEED_LINE,
  supportLine,
  supportRefusalLine,
} from '~/support/supportCopy'

type Refusal = Parameters<typeof supportRefusalLine>[0]

/**
 * Support mode's line over the feed map (0219, 0224): whose feed this is, that a running feed is
 * read-only apart from authors and Turn off, and a refusal, which makes the page read-only.
 */
const SupportBanner: FC<{ ownerAddress: string; running: boolean; refusal: Refusal | null }> = ({
  ownerAddress,
  running,
  refusal,
}) => (
  <div className="mb-6 border-b border-rule pb-3.5">
    <p className="text-[13.5px] font-bold text-ink">{supportLine(ownerAddress)}</p>
    {running && !refusal ? (
      <p className="mt-1 max-w-2xl text-[12.5px] text-ink-3">{SUPPORT_RUNNING_FEED_LINE}</p>
    ) : null}
    {refusal ? (
      <p className="mt-1 max-w-2xl text-[12.5px] text-ink" role="status">
        {supportRefusalLine(refusal)}
      </p>
    ) : null}
  </div>
)

export default SupportBanner
