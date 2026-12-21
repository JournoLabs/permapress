import { useCallback, useRef } from 'react'
import { useItem, useItemProperty, useCreateItemProperty } from '@seedprotocol/react'
import { setAndSave, type SavableProperty } from '~/helpers/propertySave'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'
import { createPropertyRow, type PropertyRecordSchema } from '~/hooks/usePropertyWrite'

/**
 * Writes one property of a post for a picker that reports a refusal itself: the Details authors
 * and publication pickers, and Publish's byline question (0249). `save` creates the row when the
 * post has none, and rejects on a refused save, after the SDK has put the value back.
 * `usePropertyWrite` is the form fields' path, which keeps the refusal as `saveError` instead.
 */
export function useSavePostProperty({
  propertyName,
  postId,
  postUid,
}: {
  propertyName: string
  postId: string
  postUid?: string
}) {
  const { property } = useItemProperty({
    propertyName,
    seedLocalId: postId,
    seedUid: postUid,
  })

  const { create: createItemProperty } = useCreateItemProperty()

  const { item: post } = useItem({
    modelName: 'Post',
    seedLocalId: postId,
    seedUid: postUid,
  })

  const schemaCache = useRef<PropertyRecordSchema | undefined>(undefined)

  const save = useCallback(
    async (value: unknown) => {
      if (property) {
        await setAndSave(property as unknown as SavableProperty, value)
      } else if (post && (postId || postUid)) {
        const created = await createPropertyRow(
          createItemProperty,
          { modelName: 'Post', propertyName, seedLocalId: postId, seedUid: postUid, value },
          schemaCache,
        )
        if (created) await setAndSave(created, value)
      }
      requestPublishPendingDiffRefresh({
        seedLocalId: (post?.seedLocalId ?? postId) || undefined,
      })
    },
    [property, createItemProperty, post, postId, postUid, propertyName],
  )

  return { property, save }
}
