import React, { FC, }          from 'react'
import { getCorrectId, }       from '@seedprotocol/sdk'
import { useItemProperty, }    from '@seedprotocol/react'
import { resolveAccent, }      from '@permapress/imprint'
import { Mark, }               from '~/components/imprint'
import SeedImageOrMark         from '~/components/Page/SeedImageOrMark'

type IdentityAvatarProps = {
  width?: number
  height?: number
  identityId: string | undefined | null
  className?: string
}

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

  return (
    <SeedImageOrMark
      property={property}
      className={`rounded-full object-cover ${className ?? ''}`}
      width={width}
      height={height}
      style={{ width, height, }}
      // No portrait: the initials on the identity's colour, as the public page draws them (0002, 0216).
      mark={
        <Mark
          kind="identity"
          name={typeof displayName?.value === 'string' ? displayName.value : ''}
          accent={resolveAccent('identity', { seedUid, seedLocalId, accent: accent?.value, },)}
          size={width ?? 40}
          className={className}
        />
      }
    />
  )
}

export default IdentityAvatar
