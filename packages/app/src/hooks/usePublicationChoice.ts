import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useItems } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { resolveAccent } from '@permapress/imprint'
import { createPublication } from '~/helpers/createPublication'
import { isInTrash, type useTrashItems } from '~/helpers/trash'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { useSupportSession } from '~/support/SupportSessionContext'

export type PublicationRow = IItem<any> & {
  name?: string
  seedUid?: string
  seedLocalId?: string
}

export type PublicationIds = { publicationSeedUid: string; publicationLocalId: string }

/**
 * Which publication the feed publishes into: the owner's publications, the one chosen, and a
 * new one named here (a draft until Save or Turn on publishes it). Support mode reads the
 * owner's rows from the network (0219), so the rows, not the query, are what this returns.
 */
export function usePublicationChoice({
  support,
  trash,
  status: { busy, setError },
  persistDraft,
}: {
  support: ReturnType<typeof useSupportSession>
  trash: ReturnType<typeof useTrashItems>
  status: Pick<FeedMapStatus, 'busy' | 'setError'>
  /** Writes the local draft; it reads the ids from `idsRef`. */
  persistDraft: () => void
}) {
  const { items: localPublications, isLoading: localPubsLoading } = useItems({
    modelName: 'Publication',
    includeEas: true,
    addressFilter: 'owned',
  })

  const supportRecords = support.active ? support.records : null
  const publications = support.active ? supportRecords?.publications : localPublications
  const pubsLoading = support.active ? !supportRecords && !support.recordsError : localPubsLoading

  const publicationRows = useMemo(() => {
    const list = (publications ?? []) as unknown as PublicationRow[]
    return list.filter((p) => !isInTrash('Publication', p, trash))
  }, [publications, trash])
  const [publicationSeedUid, setSeedUidState] = useState('')
  const [publicationLocalId, setLocalIdState] = useState('')
  // The ids as last written, for persistDraft in the same handler (G18-03). Set with the state,
  // not mirrored at render, which would still hold the previous publication there.
  const idsRef = useRef({ publicationSeedUid: '', publicationLocalId: '' })
  const setPublicationSeedUid = useCallback((uid: string) => {
    idsRef.current = { ...idsRef.current, publicationSeedUid: uid }
    setSeedUidState(uid)
  }, [])
  const setPublicationLocalId = useCallback((localId: string) => {
    idsRef.current = { ...idsRef.current, publicationLocalId: localId }
    setLocalIdState(localId)
  }, [])
  const [namingPublication, setNamingPublication] = useState(false)
  const [newPublicationName, setNewPublicationName] = useState('')
  const [createdName, setCreatedName] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)

  const selectedPublication = useMemo(() => {
    return (
      publicationRows.find(
        (p) =>
          (publicationSeedUid && p.seedUid === publicationSeedUid) ||
          (publicationLocalId && p.seedLocalId === publicationLocalId),
      ) ?? null
    )
  }, [publicationRows, publicationSeedUid, publicationLocalId])

  const hasPublication = Boolean(publicationSeedUid || publicationLocalId)
  const showNaming = namingPublication || (publicationRows.length === 0 && !publicationLocalId)

  useEffect(() => {
    if (!publicationLocalId || publicationSeedUid) return
    const row = publicationRows.find((p) => p.seedLocalId === publicationLocalId)
    if (row?.seedUid) {
      setPublicationSeedUid(row.seedUid)
      persistDraft()
    }
  }, [persistDraft, publicationLocalId, publicationRows, publicationSeedUid, setPublicationSeedUid])

  const selectPublication = useCallback(
    (row: PublicationRow) => {
      const uid = row.seedUid || ''
      const localId = row.seedLocalId || ''
      setCreatedName('')
      setNamingPublication(false)
      setNewPublicationName('')
      setPickerOpen(false)
      setPublicationSeedUid(uid)
      setPublicationLocalId(localId)
      persistDraft()
    },
    [persistDraft, setPublicationLocalId, setPublicationSeedUid],
  )

  const handleCreatePublication = useCallback(async () => {
    const name = newPublicationName.trim()
    if (!name || isCreating || busy) return
    setIsCreating(true)
    setError(null)
    try {
      const { seedLocalId } = await createPublication({ name })
      setPublicationLocalId(seedLocalId)
      setPublicationSeedUid('')
      setCreatedName(name)
      setNamingPublication(false)
      setNewPublicationName('')
      persistDraft()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create publication')
    } finally {
      setIsCreating(false)
    }
  }, [
    busy,
    isCreating,
    newPublicationName,
    persistDraft,
    setError,
    setPublicationLocalId,
    setPublicationSeedUid,
  ])

  // One name for the publication on this page (G18-16): the chosen row's, else the one named here.
  const displayName = selectedPublication?.name?.trim() || createdName
  // Every pipeline write sends it, so the server can name the feed in its emails (0222).
  const nameForWrite = displayName.trim() || undefined
  /** A name is enough to map (0139): a chosen or named publication, draft or not. */
  const named = Boolean(displayName.trim() || publicationLocalId)
  const accent = resolveAccent('publication', {
    seedUid: selectedPublication?.seedUid,
    seedLocalId: selectedPublication?.seedLocalId,
    accent: (selectedPublication as { accent?: unknown } | null | undefined)?.accent,
  })

  return {
    idsRef: idsRef as { readonly current: PublicationIds },
    publicationRows,
    pubsLoading,
    publicationSeedUid,
    setPublicationSeedUid,
    publicationLocalId,
    setPublicationLocalId,
    selectedPublication,
    createdName,
    namingPublication,
    setNamingPublication,
    newPublicationName,
    setNewPublicationName,
    pickerOpen,
    setPickerOpen,
    isCreating,
    hasPublication,
    showNaming,
    displayName,
    nameForWrite,
    named,
    accent,
    selectPublication,
    handleCreatePublication,
  }
}
