import { FC, useEffect, useMemo } from 'react'
import { useItemProperty, SeedImage } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { relationIds } from '~/helpers/relationIds'
import { Mark } from '~/components/imprint'
import SeedListRow, { RowDate, RowMeta, SeedRowState, seedRowTime, useListRowItem } from '~/components/Page/SeedListRow'
import { logFilePropertyIfUnresolved } from '~/helpers/filePropertyDebugLog'
import { UNNAMED } from '@permapress/imprint'

type Props = {
  /** The row from the list query. */
  item: IItem<any>
}

const PostListItem: FC<Props> = ({ item }) => {
  const post = useListRowItem('Post', item)
  const postLocalId = post.seedLocalId

  const { property: featureImageProperty, isLoading: isFeatureImageLoading } = useItemProperty({
    propertyName: 'featureImage',
    seedLocalId: postLocalId,
  })

  // Only posts that have a featureImage row: no property means no image, not a failure.
  useEffect(() => {
    if (!featureImageProperty) return
    logFilePropertyIfUnresolved({
      where: 'PostListItem',
      kind: 'image',
      property: featureImageProperty,
      isLoading: isFeatureImageLoading,
      extra: { title: (post as { title?: string }).title },
    })
  }, [featureImageProperty, featureImageProperty?.value, isFeatureImageLoading, post])
  const authorCount = useMemo(
    () => relationIds((post as { authors?: unknown }).authors).length,
    [post],
  )

  const editHref = `/posts/${post.seedUid || post.seedLocalId}/edit`
  const title = (post as { title?: string }).title
  const summary = (post as { summary?: string }).summary
  const time = seedRowTime(post)

  return (
    <SeedListRow
      model="Post"
      item={post}
      href={editHref}
      label={title || UNNAMED.Post}
      title={title || UNNAMED.Post}
      titleClassName={!title ? 'text-ink-3' : undefined}
      mark={
        featureImageProperty ? (
          <div className="size-slot overflow-hidden rounded-[16px]">
            <SeedImage
              imageProperty={featureImageProperty}
              alt=""
              className="size-slot object-cover"
              width={40}
            />
          </div>
        ) : (
          <Mark kind="media" title={title || 'Post'} className="bg-wash text-ink-3" />
        )
      }
      meta={
        <RowMeta
          parts={[
            time != null && <RowDate time={time} />,
            authorCount > 0 && (
              <span>
                {authorCount} {authorCount === 1 ? 'author' : 'authors'}
              </span>
            ),
            summary && <span className="line-clamp-1 max-w-[32ch]">{summary}</span>,
          ]}
        />
      }
      state={<SeedRowState seedLocalId={postLocalId} seedUid={post.seedUid} published="published" />}
    />
  )
}

export default PostListItem
