import { useId, type FC } from 'react'
import { emptyBand, type BandInput } from '@permapress/imprint'

/**
 * Fills a banner that has no `coverImage` (0203, 0204, 0212) in the record's sealed `bannerStyle`.
 * Place it inside the band, which keeps its own height and overflow.
 */
const EmptyBand: FC<Omit<BandInput, 'id'>> = (input) => {
  const id = `b${useId()}`
  const band = emptyBand({ ...input, id })
  return (
    <span
      className="absolute inset-0 block *:block"
      style={band.css}
      aria-hidden="true"
      dangerouslySetInnerHTML={band.svg ? { __html: band.svg } : undefined}
    />
  )
}

export default EmptyBand
