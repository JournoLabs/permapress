import { CSSProperties, FC, ReactNode, SyntheticEvent, useEffect, useState } from 'react'
import { SeedImage } from '@seedprotocol/react'
import type { IItemProperty } from '@seedprotocol/sdk'
import { seedImageRetriesGateway } from '~/helpers/image'

/** A value an `<img>` can draw as it is; anything else is a file name `SeedImage` looks up. */
const DISPLAYABLE = /^(blob|https|data):/

type Props = {
  property: IItemProperty<any> | null | undefined
  /** Drawn when there is no image, or when it can't be loaded (0002). */
  mark: ReactNode
  alt?: string
  width?: number
  height?: number
  className?: string
  style?: CSSProperties
}

/**
 * A record's avatar or logo, else its mark. `SeedImage` leaves a broken image when a local file
 * fails, and moves on by itself when a gateway does, so only the first falls back here.
 */
const SeedImageOrMark: FC<Props> = ({ property, mark, alt = '', ...img }) => {
  const [failed, setFailed] = useState(false)
  const value = typeof property?.value === 'string' ? property.value : ''

  useEffect(() => {
    setFailed(false)
  }, [value])

  if (!property || !value || failed) return <>{mark}</>
  if (DISPLAYABLE.test(value)) {
    return <img {...img} src={value} alt={alt} onError={() => setFailed(true)} />
  }
  return (
    <SeedImage
      {...img}
      imageProperty={property}
      alt={alt}
      onError={(e: SyntheticEvent<HTMLImageElement>) => {
        if (!seedImageRetriesGateway(e)) setFailed(true)
      }}
    />
  )
}

export default SeedImageOrMark
