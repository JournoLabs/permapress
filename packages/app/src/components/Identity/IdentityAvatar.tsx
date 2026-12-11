import React, { FC, HTMLAttributes, SyntheticEvent, useState, useCallback, useEffect, }  from 'react'
import { getCorrectId, } from '@seedprotocol/sdk'
import { useItemProperty, SeedImage, } from '@seedprotocol/react'
import { resolveAccent, }                       from '@permapress/imprint'
import { Mark, }                                from '~/components/imprint'
import { seedImageRetriesGateway, }             from '~/helpers/image'
import debug from 'debug'

const logger = debug('permaPress:components:IdentityAvatar')

type IdentityAvatarProps = HTMLAttributes<HTMLDivElement> & {
  width?: number
  height?: number
  identityId: string | undefined | null
}

const avatarStyle = (width?: number, height?: number) => ({
  height : height ? `${height}px` : undefined,
  width  : width ? `${width}px` : undefined,
})

export const IdentityAvatar: FC<IdentityAvatarProps> = ({ identityId, height, width, className, },) => {

  const { localId: seedLocalId, uid: seedUid, } = getCorrectId(identityId,)

  const { property, } = useItemProperty({
    propertyName : 'avatarImage',
    seedLocalId,
    seedUid,
  })
  const { property: displayName, } = useItemProperty({
    propertyName : 'displayName',
    seedLocalId,
    seedUid,
  })
  const { property: accent, } = useItemProperty({
    propertyName : 'accent',
    seedLocalId,
    seedUid,
  })

  const [imageLoadError, setImageLoadError] = useState(false,)

  useEffect(() => {
    setImageLoadError(false,)
  }, [ property?.value, ])

  const hasDisplayableUrl =
    property?.value &&
    typeof property.value === 'string' &&
    (property.value.startsWith('blob:',) ||
      property.value.startsWith('https:',) ||
      property.value.startsWith('data:',))

  const isFilenameBased = property?.value &&
    typeof property.value === 'string' &&
    !hasDisplayableUrl

  const handleImageError = useCallback(() => {
    logger('Avatar image failed to load, falling back to the initials')
    setImageLoadError(true,)
  }, [])

  // No portrait: the initials on the identity's colour, as the public page draws them (0002, 0216).
  const initialsMark = (
    <Mark
      kind="identity"
      name={typeof displayName?.value === 'string' ? displayName.value : ''}
      accent={resolveAccent('identity', { seedUid, seedLocalId, accent: accent?.value, },)}
      size={width ?? 40}
      className={className}
    />
  )

  if (imageLoadError || !hasDisplayableUrl && !isFilenameBased) {
    return initialsMark
  }

  if (hasDisplayableUrl) {
    return (
      <img
        className={`rounded-full object-cover ${className ?? ''}`}
        width={width}
        height={height}
        style={avatarStyle(width, height)}
        src={property!.value as string}
        alt={''}
        onError={handleImageError}
      />
    )
  }

  if (isFilenameBased && property) {
    return (
      <SeedImage
        className={`rounded-full object-cover ${className ?? ''}`}
        width={width}
        height={height}
        style={avatarStyle(width, height)}
        imageProperty={property}
        alt={''}
        onError={(e: SyntheticEvent<HTMLImageElement>,) => {
          if (!seedImageRetriesGateway(e,)) handleImageError()
        }}
      />
    )
  }

  return initialsMark
}

export default IdentityAvatar