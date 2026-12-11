import { FC } from 'react'
import { Navigate, useParams } from 'react-router'

/** Former parallel edit route — manage is edit-in-place on the index route (0073). */
const PortfolioPage: FC = () => {
  const { portfolioId } = useParams()
  return <Navigate to={`/portfolios/${portfolioId ?? ''}`} replace />
}

export default PortfolioPage
