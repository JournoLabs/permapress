import { useCallback, useEffect, useMemo, useRef, useState, } from 'react'
import { ActorRefFrom, createActor, SnapshotFrom, Subscription, } from 'xstate'
import { importPostMachine, }                                 from '~/services/importPost/importPostMachine'
import { useSelector, }                   from '@xstate/react'
import type { Item }                                          from '@seedprotocol/sdk'
import { useCreateItem } from '@seedprotocol/react'
import { useBillingSession } from '~/billing/BillingSessionContext'

type ImportPostMachineSnapshot = SnapshotFrom<typeof importPostMachine>
type ImportPostService = ActorRefFrom<typeof importPostMachine>

export const useImportPost = () => {
  const { createItem, } = useCreateItem()
  const { token, ensureSession, } = useBillingSession()
  // Web's fetch is signed in (0235): the stored session, else ask the author to sign in.
  const getSession = useCallback(
    async (): Promise<string | null> => token ?? ensureSession(),
    [ token, ensureSession, ],
  )
  const [ importService, setImportService, ] = useState<ImportPostService>()

  const placeholderActor = useMemo(
    () => createActor(importPostMachine, { input : { url : '', createItem, getSession, }, }),
    [ createItem, getSession, ],
  )

  const actorForSelector = importService ?? placeholderActor
  const subscriptionRef = useRef<Subscription | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)

  const isImporting = useRef(false,)

  const status = useSelector(actorForSelector, (snapshot,) => {
    if (!snapshot) {
      return
    }
    return snapshot.value
  },)

  const failedStep = useSelector(actorForSelector, (snapshot,) => snapshot?.context?.failedStep,)
  const failureMessage = useSelector(actorForSelector, (snapshot,) => snapshot?.context?.failureMessage,)

  const importedPostId = useSelector(actorForSelector, (snapshot,) => {
    if (!snapshot || !snapshot.context) {
      return
    }
    const post = snapshot.context.post
    if (!post) return
    const seedLocalId = post.seedLocalId
    const seedUid = (post as { seedUid?: string }).seedUid
    return seedLocalId ?? seedUid ?? undefined
  },)

  const importPost = useCallback(async (url: string,): Promise<Item<any> | undefined> => {
    if (!url || isImporting.current) {
      return
    }
    isImporting.current = true
    setIsLoading(true)

    const _importService = createActor(importPostMachine, {
      input : {
        url,
        createItem,
        getSession,
      },
    },)

    setImportService(_importService,)
    return new Promise((resolve,) => {
      subscriptionRef.current?.unsubscribe()
      subscriptionRef.current = _importService.subscribe((snapshot: ImportPostMachineSnapshot,) => {
        if (snapshot.value === 'success' || snapshot.value === 'failure') {
          // Release the form so the page can show a failure and take another URL
          isImporting.current = false
          setIsLoading(false)
          resolve(snapshot.value === 'success' ? snapshot.context.post : undefined,)
        }
      },)
      _importService.start()
    },)
  }, [ createItem, getSession, ],)

  useEffect(() => {
    return () => {
      subscriptionRef.current?.unsubscribe()
    }
  }, [],)

  return {
    importPost,
    isLoading,
    status,
    failedStep,
    failureMessage,
    importedPostId,
  }
}
