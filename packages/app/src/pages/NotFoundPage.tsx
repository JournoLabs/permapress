import { FC } from 'react'
import { Link, useLocation } from 'react-router'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { buttonVariants } from '~/components/ui/button'

/** Router miss inside the shell — the sidebar stays, so the author can navigate out. */
const NotFoundPage: FC = () => {
  const { pathname } = useLocation()

  return (
    <PageContainer>
      <PageHeader
        title="Page not found"
        description={
          <>
            Nothing in PermaPress lives at <code className="font-mono">{pathname}</code>. The
            address may be mistyped, or the section may have moved.
          </>
        }
      />
      <Link to="/posts" className={buttonVariants({ className: 'mt-6' })}>
        Go to Posts
      </Link>
    </PageContainer>
  )
}

export default NotFoundPage
