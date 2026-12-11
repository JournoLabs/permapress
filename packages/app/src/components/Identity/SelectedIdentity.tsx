import { FC, }            from 'react'
import IdentityAvatar            from '~/components/Identity/IdentityAvatar'
import type { IItem } from '@seedprotocol/sdk'
import { Link } from 'react-router'

type Props = {
  identityOption: IItem<any>
}

const SelectedIdentity: FC<Props> = ({ identityOption, },) => {

  return (
    // A router link: desktop's hash router has no /identities file, and on web a plain href reloads.
    <Link
      to={`/identities/${identityOption.seedUid || identityOption.seedLocalId}`}
      className={'relative rounded-full hover:opacity-75'}
    >
      <IdentityAvatar identityId={identityOption.seedUid || identityOption.seedLocalId} width={24} height={24} />
    </Link>
  )
}

export default SelectedIdentity
