import { FC } from 'react'
import { Navigate, useParams } from 'react-router'

/** Former read-only publication page — manage is edit-in-place on the index route (0073). */
const PublicationPage: FC = () => {
  const { publicationId } = useParams()
  return <Navigate to={`/publications/${publicationId ?? ''}`} replace />
}

export default PublicationPage
