import { useCallback } from 'react'
import { useItem, useItemProperty, useCreateItemProperty } from '@seedprotocol/react'
import { setAndSave, type SavableProperty } from '~/helpers/propertySave'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'

/**
 * Writes a post's `authors`: the Details picker and Publish's byline question (0249) both save here.
 * A failed save rejects; the SDK has put the value back.
 */
export function useSavePostAuthors({ postId, postUid }: { postId: string; postUid?: string }) {
  const { property: authorsProperty } = useItemProperty({
    propertyName: 'authors',
    seedLocalId: postId,
    seedUid: postUid,
  })

  const { create: createItemProperty } = useCreateItemProperty()

  const { item: post } = useItem({
    modelName: 'Post',
    seedLocalId: postId,
    seedUid: postUid,
  })

  const saveAuthors = useCallback(
    async (identityIds: string[]) => {
      if (authorsProperty) {
        await setAndSave(authorsProperty as unknown as SavableProperty, identityIds)
      } else if (post && (postId || postUid)) {
        const created = createItemProperty({
          propertyName: 'authors',
          modelName: 'Post',
          seedLocalId: postId || undefined,
          seedUid: postUid,
          propertyValue: identityIds,
        })
        if (created) await setAndSave(created as unknown as SavableProperty, identityIds)
      }
      requestPublishPendingDiffRefresh({
        seedLocalId: (post?.seedLocalId ?? postId) || undefined,
      })
    },
    [authorsProperty, createItemProperty, post, postId, postUid],
  )

  return { authorsProperty, saveAuthors }
}
