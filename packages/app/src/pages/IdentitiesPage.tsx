import type { FC } from 'react'
import { relationUid, shortenHex, UNNAMED } from '@permapress/imprint'
import { useActiveAccount, useActiveWalletChain } from 'thirdweb/react'
import type { IItem } from '@seedprotocol/sdk'
import IdentityListItem from '~/components/Identity/IdentityListItem'
import CreateListPage from '~/components/Page/CreateListPage'
import type { ListSection } from '~/components/Page/OwnedListRows'
import { createIdentity } from '~/helpers/createIdentity'
import { useFeature } from '~/helpers/features'
import { recordName } from '~/helpers/recordName'
import { useOwnedItems } from '~/hooks/useOwnedList'

/** An identity with no version row has nothing to show (kept from the monorepo import). */
const hasVersion = (i: IItem<any>): boolean => i.versionsCount > 0
const create = () => createIdentity()
const keptFor = (i: IItem<any>) => relationUid((i as { keptFor?: unknown }).keptFor)?.toLowerCase() ?? null

/** A stand-in's row names the publication that keeps it (0246). */
const StandInRow: FC<{ item: IItem<any> }> = ({ item }) => {
  const { items: publications } = useOwnedItems('Publication')
  const ref = keptFor(item)
  const keeper = publications.find((p) => p.seedUid?.toLowerCase() === ref || p.seedLocalId?.toLowerCase() === ref)
  return <IdentityListItem item={item} keptBy={keeper ? recordName(keeper, UNNAMED.Publication) : 'your publication'} />
}

const standInsSection: ListSection = {
  has: (identity) => keptFor(identity) !== null,
  draw: (rows) => (
    <section className="mt-8">
      <h2 className="text-[15px] font-bold tracking-tight text-ink">Stand-ins</h2>
      <p className="mb-3 mt-1 text-[12.5px] text-ink-3">
        Stand-ins are bylines your publications keep for contributors until they claim them.
      </p>
      <div className="border-t border-rule">{rows}</div>
    </section>
  ),
}

const IdentitiesPage: FC = () => {
  const address = useActiveAccount()?.address
  const chain = useActiveWalletChain()
  const standIns = useFeature('stand-ins')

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
      row={(identity) => (standIns && keptFor(identity) ? <StandInRow item={identity} /> : <IdentityListItem item={identity} />)}
      section={standIns ? standInsSection : undefined}
    />
  )
}

export default IdentitiesPage
