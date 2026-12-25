import { FC } from 'react'
import { useItemProperty } from '@seedprotocol/react'
import { resolveAccent } from '@permapress/imprint'
import { Mark } from '~/components/imprint'
import SeedImageOrMark from '~/components/Page/SeedImageOrMark'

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

  const displayName = label.trim() || 'Publication'

  return (
    <SeedImageOrMark
      property={logoProperty}
      alt={`Logo for ${displayName}`}
      className={`h-6 w-6 shrink-0 rounded-[6px] bg-wash object-cover ${className ?? ''}`}
      width={48}
      height={48}
      mark={
        <Mark
          kind="pub"
          size={24}
          title={displayName}
          accent={resolveAccent('publication', { seedUid, seedLocalId, accent })}
          className={className}
        />
      }
    />
  )
}

export default PublicationLogoThumbnail
