import type { FC } from 'react'
import { Link } from 'react-router'
import CreateListPage from '~/components/Page/CreateListPage'
import NamedListItem from '~/components/Page/NamedListItem'
import { createPublication } from '~/helpers/createPublication'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { settingsPath } from '~/pages/settingsTabs'

const create = () => createPublication()

const PublicationsPage: FC = () => {
  const { billingEnabled, isPremium, loading: billingLoading } = usePremiumEntitlement()

  return (
    <CreateListPage
      modelName="Publication"
      noun={['publication', 'publications']}
      title="Publications"
      description="Create and manage your publications"
      notice={
        billingEnabled && !billingLoading && !isPremium ? (
          <p className="mt-4 text-sm text-ink-2">
            <Link to={settingsPath('premium')} className="font-medium text-ink underline">
              Upgrade to Premium
            </Link>{' '}
            for upcoming subscriber-only features.
          </p>
        ) : null
      }
      lede="A publication is the host for your published posts. Create one to start publishing."
      create={create}
      row={(publication) => <NamedListItem model="Publication" item={publication} />}
    />
  )
}

export default PublicationsPage
