import { useEffect } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { useActiveAccount } from 'thirdweb/react'
import { useOwnedItems } from '~/hooks/useOwnedList'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'
import { startStore, useStartStore, type StartPath } from '~/helpers/gettingStarted'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { UNNAMED } from '@permapress/imprint'

export type StepKey = 'post' | 'signin' | 'publish' | 'premium' | 'map'

type PostRef = { seedLocalId: string; title: string }

function postRef(item: IItem<any>): PostRef {
  const title = (item as { title?: unknown }).title
  return {
    seedLocalId: item.seedLocalId,
    title: typeof title === 'string' && title.trim() ? title.trim() : UNNAMED.Post,
  }
}

/**
 * Getting started, derived (0192). Nothing here is stored except the author's answer: a step is
 * done when the app can see that it is. A returning author on a new device finds their steps done.
 */
export function useGettingStarted() {
  const store = useStartStore()
  const account = useActiveAccount()
  const { billingEnabled, isPremium, loading: billingLoading } = usePremiumEntitlement()
  const { items: visible, isLoading } = useOwnedItems('Post')
  const loaded = !isLoading
  const published = visible.find((p: IItem<any>) => isValidEasAttestationUid(p.seedUid))
  const draft = visible.find((p: IItem<any>) => !isValidEasAttestationUid(p.seedUid))

  const hasPublished = published != null
  const hasPost = visible.length > 0
  const connected = account?.address != null

  useEffect(() => {
    if (loaded && hasPublished) startStore.observeLive()
  }, [loaded, hasPublished])

  // A path that can't be bought is not offered (principle 15).
  const feedOffered = billingEnabled
  const path: StartPath | null = store.path === 'feed' && !feedOffered ? null : store.path

  const steps: StepKey[] =
    path === 'feed' ? ['signin', 'premium', 'map'] : path ? ['post', 'signin', 'publish'] : []

  const isDone = (key: StepKey): boolean => {
    switch (key) {
      case 'post':
        return hasPost
      case 'signin':
        return connected
      case 'publish':
        return hasPublished
      case 'premium':
        return isPremium
      case 'map':
        return false
    }
  }

  const remaining = steps.filter((k) => !isDone(k)).length

  return {
    loaded,
    path,
    feedOffered,
    steps,
    isDone,
    remaining,
    hasPost,
    hasPublished,
    connected,
    address: account?.address ?? null,
    isPremium,
    billingLoading,
    /** The post the author would open next: a draft, else the latest published one. */
    draft: draft ? postRef(draft) : null,
    publishedPost: published ? postRef(published) : null,
    /** The sidebar block and the modal are both gone once hidden. */
    shown: !store.hidden,
    store,
  }
}
