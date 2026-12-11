import type { FC } from 'react'
import { Link } from 'react-router'
import { useActiveAccount } from 'thirdweb/react'
import EmptyList from '~/components/Page/EmptyList'
import { buttonVariants } from '~/components/ui/button'

type Props = {
  /** The page's create, shared with its header button. */
  onCreate: () => void
  isCreating: boolean
  error?: string | null
}

const PostsEmpty: FC<Props> = ({ onCreate, isCreating, error }) => {
  const account = useActiveAccount()

  return (
    <EmptyList
      title="No posts yet"
      lede="A post is a draft on this device until you publish it. Publishing writes a permanent record."
      connectStrip={
        account
          ? undefined
          : 'Connect an account to download posts you’ve already published.'
      }
      error={error}
    >
      <Link
        to="/posts/import"
        className={buttonVariants({ size: 'verb' })}
      >
        Bring one in
      </Link>
      <button
        type="button"
        disabled={isCreating}
        onClick={onCreate}
        className={buttonVariants({ variant: 'outline', size: 'chip' })}
      >
        {isCreating ? 'Creating…' : 'New post'}
      </button>
    </EmptyList>
  )
}

export default PostsEmpty
