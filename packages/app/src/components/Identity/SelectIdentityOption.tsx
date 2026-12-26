import { FC } from 'react'
import { Check } from 'lucide-react'
import type { IItem } from '@seedprotocol/sdk'
import { UNNAMED } from '@permapress/imprint'
import IdentityAvatar from '~/components/Identity/IdentityAvatar'
import { classNames } from '~/helpers'

type Props = {
  identity: IItem<any>
  selected?: boolean
}

const SelectIdentityOption: FC<Props> = ({ identity, selected }) => {
  return (
    <>
      <div className="flex items-center flex-1 min-w-0">
        <IdentityAvatar
          identityId={identity.seedUid || identity.seedLocalId}
          width={12}
          height={12}
        />
        <span
          className={classNames('ml-3 truncate', selected ? 'font-semibold' : '')}
        >
          {(identity as { displayName?: string }).displayName || UNNAMED.Identity}
        </span>
      </div>

      {selected && (
        <span className="ml-auto text-ink">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </>
  )
}

export default SelectIdentityOption
