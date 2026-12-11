import type { FC } from 'react'
import { Loader2 } from 'lucide-react'
import NamedListItem from '~/components/Page/NamedListItem'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import OwnedListRows from '~/components/Page/OwnedListRows'
import ListCreateNew from '~/components/Page/ListCreateNew'
import { createPortfolio } from '~/helpers/createPortfolio'
import { useOwnedList } from '~/hooks/useOwnedList'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { Button } from '~/components/ui/button'

const create = () => createPortfolio()
const portfolioPath = (id: string) => `/portfolios/${id}`

const PortfoliosPage: FC = () => {
  const list = useOwnedList({ modelName: 'Portfolio', noun: ['portfolio', 'portfolios'] })
  const { start, isCreating, error } = useCreateAndOpen(
    create,
    portfolioPath,
    'Couldn’t create a portfolio. Try again.',
  )

  return (
    <PageContainer>
      <PageHeader
        title="Portfolios"
        description="Create and manage your portfolios"
        actions={
          list.hasItems ? (
            <Button type="button" disabled={isCreating} onClick={start}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              Create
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
        nouns="portfolios"
        empty={
          <ListCreateNew
            nouns="portfolios"
            lede="A portfolio is a curated public home for links and stories. Create one to get started."
            action="Create portfolio"
            onCreate={start}
            isCreating={isCreating}
            error={error}
          />
        }
        row={(portfolio) => <NamedListItem model="Portfolio" item={portfolio} />}
      />
    </PageContainer>
  )
}

export default PortfoliosPage
