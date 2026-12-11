import { FC } from 'react'
import { Navigate, useParams } from 'react-router'

/** /edit is the same manage surface as the identity page (0073). */
const IdentityEditPage: FC = () => {
  const { identityId } = useParams()
  if (!identityId) {
    return <Navigate to="/identities" replace />
  }
  return <Navigate to={`/identities/${identityId}`} replace />
}

export default IdentityEditPage
