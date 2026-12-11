import { FC, SyntheticEvent, useCallback, useEffect, useState } from 'react'
import { useItemProperty, SeedImage } from '@seedprotocol/react'
import { resolveAccent } from '@permapress/imprint'
import { Mark } from '~/components/imprint'
import { seedImageRetriesGateway } from '~/helpers/image'

type Props = {
  seedLocalId: string
  seedUid?: string | null
  label: string
  /** The title's sealed or edited `accent`, so the mark draws the colour the Publications list does. */
  accent?: unknown
  className?: string
}

export const PublicationLogoThumbnail: FC<Props> = ({
  seedLocalId,
  seedUid,
  label,
  accent,
  className,
}) => {
  const { property: logoProperty } = useItemProperty({
    propertyName: 'logo',
    seedLocalId,
    seedUid: seedUid ?? undefined,
  })

  const [imageLoadError, setImageLoadError] = useState(false)

  useEffect(() => {
    setImageLoadError(false)
  }, [logoProperty?.value])

  const handleImageError = useCallback((e: SyntheticEvent<HTMLImageElement>) => {
    if (seedImageRetriesGateway(e)) return
    setImageLoadError(true)
  }, [])

  const displayName = label.trim() || 'Publication'

  const rawValue = logoProperty?.value
  const hasValue = typeof rawValue === 'string' && rawValue.length > 0

  if (imageLoadError || !logoProperty || !hasValue) {
    return (
      <Mark
        kind="pub"
        size={24}
        title={displayName}
        accent={resolveAccent('publication', { seedUid, seedLocalId, accent })}
        className={className}
      />
    )
  }

  return (
    <SeedImage
      imageProperty={logoProperty}
      alt={`Logo for ${displayName}`}
      className={`h-6 w-6 shrink-0 rounded-[6px] bg-wash object-cover ${className ?? ''}`}
      width={48}
      height={48}
      onError={handleImageError}
    />
  )
}

export default PublicationLogoThumbnail
