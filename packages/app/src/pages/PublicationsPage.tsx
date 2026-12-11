import type { FC } from 'react'
import { Link } from 'react-router'
import { Loader2 } from 'lucide-react'
import NamedListItem from '~/components/Page/NamedListItem'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import OwnedListRows from '~/components/Page/OwnedListRows'
import ListCreateNew from '~/components/Page/ListCreateNew'
import { createPublication } from '~/helpers/createPublication'
import { useOwnedList } from '~/hooks/useOwnedList'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { Button } from '~/components/ui/button'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { settingsPath } from '~/pages/settingsTabs'

const create = () => createPublication()
const publicationPath = (id: string) => `/publications/${id}`

const PublicationsPage: FC = () => {
  const { billingEnabled, isPremium, loading: billingLoading } = usePremiumEntitlement()
  const list = useOwnedList({ modelName: 'Publication', noun: ['publication', 'publications'] })
  const { start, isCreating, error } = useCreateAndOpen(
    create,
    publicationPath,
    'Couldn’t create a publication. Try again.',
  )

  return (
    <PageContainer>
      <PageHeader
        title="Publications"
        description="Create and manage your publications"
        actions={
          list.hasItems ? (
            <Button type="button" disabled={isCreating} onClick={start}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              Create
            </Button>
          ) : undefined
        }
      />
      {billingEnabled && !billingLoading && !isPremium && (
        <p className="mt-4 text-sm text-ink-2">
          <Link to={settingsPath('premium')} className="font-medium text-ink underline">
            Upgrade to Premium
          </Link>{' '}
          for upcoming subscriber-only features.
        </p>
      )}
      {error && !list.isEmpty && (
        <div className="mt-4 rounded-lg bg-danger-soft p-4 text-sm text-danger" role="alert">
          {error}
        </div>
      )}
      <OwnedListRows
        list={list}
        nouns="publications"
        empty={
          <ListCreateNew
            nouns="publications"
            lede="A publication is the host for your published posts. Create one to start publishing."
            action="Create publication"
            onCreate={start}
            isCreating={isCreating}
            error={error}
          />
        }
        row={(publication) => <NamedListItem model="Publication" item={publication} />}
      />
    </PageContainer>
  )
}

export default PublicationsPage
