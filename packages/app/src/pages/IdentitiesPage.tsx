import type { FC } from 'react'
import { shortenHex } from '@permapress/imprint'
import { useActiveAccount, useActiveWalletChain } from 'thirdweb/react'
import type { IItem } from '@seedprotocol/sdk'
import { Loader2 } from 'lucide-react'
import IdentityListItem from '~/components/Identity/IdentityListItem'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import OwnedListRows from '~/components/Page/OwnedListRows'
import ListCreateNew from '~/components/Page/ListCreateNew'
import { createIdentity } from '~/helpers/createIdentity'
import { useOwnedList } from '~/hooks/useOwnedList'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { Button } from '~/components/ui/button'

/** An identity with no version row has nothing to show (kept from the monorepo import). */
const hasVersion = (i: IItem<any>): boolean => i.versionsCount > 0
const create = () => createIdentity()
const identityPath = (id: string) => `/identities/${id}`

const IdentitiesPage: FC = () => {
  const account = useActiveAccount()
  const address = account?.address
  const chain = useActiveWalletChain()
  const list = useOwnedList({ modelName: 'Identity', noun: ['identity', 'identities'], keep: hasVersion })
  const { start, isCreating, error } = useCreateAndOpen(
    create,
    identityPath,
    'Couldn’t create an identity. Try again.',
  )

  return (
    <PageContainer>
      <PageHeader
        title={chain?.name ? `Identities on ${chain.name}` : 'Identities'}
        description={
          account ? (
            <>
              All the identities available for{' '}
              <span className="font-mono">{shortenHex(address)}</span>. Drafts are not yet
              published and are only stored on this device.
            </>
          ) : (
            'All identities are stored on this device and are only publicly visible after publishing.'
          )
        }
        actions={
          list.hasItems ? (
            <Button type="button" disabled={isCreating} onClick={start}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              Create identity
            </Button>
          ) : undefined
        }
      />
      {error && !list.isEmpty && (
        <div className="mt-4 rounded-lg bg-danger-soft p-4 text-sm text-danger" role="alert">
          {error}
        </div>
      )}
      <OwnedListRows
        list={list}
        nouns="identities"
        empty={
          <ListCreateNew
            nouns="identities"
            lede="An identity is the name you publish under. Create one to sign the posts you publish."
            action="Create identity"
            onCreate={start}
            isCreating={isCreating}
            error={error}
          />
        }
        row={(identity) => <IdentityListItem item={identity} />}
      />
    </PageContainer>
  )
}

export default IdentitiesPage
