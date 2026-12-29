import type { FC } from 'react'
import { shortenHex } from '@permapress/imprint'
import { useWalletSession } from '~/wallet'
import type { IItem } from '@seedprotocol/sdk'
import IdentityListItem from '~/components/Identity/IdentityListItem'
import { keptFor, StandInRow, StandInSection } from '~/components/Identity/StandInRow'
import CreateListPage from '~/components/Page/CreateListPage'
import type { ListSection } from '~/components/Page/OwnedListRows'
import { createIdentity } from '~/helpers/createIdentity'
import { useFeature } from '~/helpers/features'

/** An identity with no version row has nothing to show (kept from the monorepo import). */
const hasVersion = (i: IItem<any>): boolean => i.versionsCount > 0
const create = () => createIdentity()

const standInsSection: ListSection = {
  has: (identity) => keptFor(identity) !== null,
  draw: (rows, items) => <StandInSection items={items}>{rows}</StandInSection>,
}

const IdentitiesPage: FC = () => {
  const session = useWalletSession()
  const standIns = useFeature('stand-ins')

  return (
    <CreateListPage
      modelName="Identity"
      noun={['identity', 'identities']}
      title={session?.chain?.name ? `Identities on ${session.chain.name}` : 'Identities'}
      description={
        session ? (
          <>
            All the identities available for{' '}
            <span className="font-mono">{shortenHex(session.address)}</span>. Drafts are not yet
            published and are only stored on this device.
          </>
        ) : (
          'All identities are stored on this device and are only publicly visible after publishing.'
        )
      }
      lede="An identity is the name you publish under. Create one to sign the posts you publish."
      create={create}
      keep={hasVersion}
      row={(identity) => (standIns && keptFor(identity) ? <StandInRow item={identity} /> : <IdentityListItem item={identity} />)}
      section={standIns ? standInsSection : undefined}
    />
  )
}

export default IdentitiesPage
