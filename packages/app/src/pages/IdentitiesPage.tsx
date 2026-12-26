import type { FC } from 'react'
import { shortenHex } from '@permapress/imprint'
import { useActiveAccount, useActiveWalletChain } from 'thirdweb/react'
import type { IItem } from '@seedprotocol/sdk'
import IdentityListItem from '~/components/Identity/IdentityListItem'
import CreateListPage from '~/components/Page/CreateListPage'
import { createIdentity } from '~/helpers/createIdentity'

/** An identity with no version row has nothing to show (kept from the monorepo import). */
const hasVersion = (i: IItem<any>): boolean => i.versionsCount > 0
const create = () => createIdentity()

const IdentitiesPage: FC = () => {
  const address = useActiveAccount()?.address
  const chain = useActiveWalletChain()

  return (
    <CreateListPage
      modelName="Identity"
      noun={['identity', 'identities']}
      title={chain?.name ? `Identities on ${chain.name}` : 'Identities'}
      description={
        address ? (
          <>
            All the identities available for{' '}
            <span className="font-mono">{shortenHex(address)}</span>. Drafts are not yet
            published and are only stored on this device.
          </>
        ) : (
          'All identities are stored on this device and are only publicly visible after publishing.'
        )
      }
      lede="An identity is the name you publish under. Create one to sign the posts you publish."
      create={create}
      keep={hasVersion}
      row={(identity) => <IdentityListItem item={identity} />}
    />
  )
}

export default IdentitiesPage
