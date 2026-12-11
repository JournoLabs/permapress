import { FC } from 'react'
import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import ErrorScreen from '~/components/ErrorScreen'
import { buttonVariants } from '~/components/ui/button'

/** Route `errorElement` — a render crash anywhere in the shell. Same frame as a failed startup. */
const RouteErrorPage: FC = () => {
  const error = useRouteError()
  console.error('[router] route error', error)

  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error)

  return (
    <ErrorScreen
      title="Something went wrong"
      detail={detail}
      actions={
        <Link to="/posts" reloadDocument className={buttonVariants({ variant: 'outline' })}>
          Go to Posts
        </Link>
      }
    />
  )
}

export default RouteErrorPage
