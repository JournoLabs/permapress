import type { FC } from 'react'
import CreateListPage from '~/components/Page/CreateListPage'
import NamedListItem from '~/components/Page/NamedListItem'
import { createPortfolio } from '~/helpers/createPortfolio'

const create = () => createPortfolio()

const PortfoliosPage: FC = () => (
  <CreateListPage
    modelName="Portfolio"
    noun={['portfolio', 'portfolios']}
    title="Portfolios"
    description="Create and manage your portfolios"
    lede="A portfolio is a curated public home for links and stories. Create one to get started."
    create={create}
    row={(portfolio) => <NamedListItem model="Portfolio" item={portfolio} />}
  />
)

export default PortfoliosPage
