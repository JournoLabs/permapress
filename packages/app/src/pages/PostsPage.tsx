import type { FC } from 'react'
import { useCreateItem } from '@seedprotocol/react'
import { Link } from 'react-router'
import { Loader2 } from 'lucide-react'
import PostListItem from '~/components/Post/PostListItem'
import PageContainer from '~/components/Page/PageContainer'
import PostsEmpty from '~/components/Post/PostsEmpty'
import PageHeader from '~/components/Page/PageHeader'
import OwnedListRows from '~/components/Page/OwnedListRows'
import { postEditPath } from '~/helpers/publishRecordRoutes'
import { useOwnedList } from '~/hooks/useOwnedList'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { Button, buttonVariants } from '~/components/ui/button'
import { cn } from '~/lib/utils'

const PostsPage: FC = () => {
  const list = useOwnedList({ modelName: 'Post', noun: ['post', 'posts'] })
  const { createItem } = useCreateItem()
  const create = useCreateAndOpen(
    () => createItem('Post'),
    postEditPath,
    'Couldn’t create a post. Try again.',
  )

  return (
    <PageContainer>
      <PageHeader
        title="Posts"
        description="Create and manage your posts"
        actions={
          list.hasItems ? (
            <div className="flex flex-row items-center gap-x-4">
              <Button type="button" variant="outline" disabled={create.isCreating} onClick={create.start}>
                {create.isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
                Create
              </Button>
              <Link to="/posts/import" className={cn(buttonVariants())}>
                Import
              </Link>
            </div>
          ) : undefined
        }
      />
      {create.error && !list.isEmpty && (
        <div className="mt-4 rounded-lg bg-danger-soft p-4 text-sm text-danger" role="alert">
          {create.error}
        </div>
      )}
      <OwnedListRows
        list={list}
        nouns="posts"
        empty={<PostsEmpty onCreate={create.start} isCreating={create.isCreating} error={create.error} />}
        row={(post) => <PostListItem item={post} />}
      />
    </PageContainer>
  )
}

export default PostsPage
