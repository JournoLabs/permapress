import { useCallback, useRef, useState, type MutableRefObject } from 'react'
import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import type { FieldMapperRow } from '@seedprotocol/mapping/react'
import AssembleStack, { SlugFact } from '~/components/Feed/AssembleStack'
import { resolveFeedUrl, type FeedResolveResponse } from '~/helpers/autoPublishApi'
import { resolveMediaAbsoluteUrl } from '~/helpers/permapressApi'
import type { AssembleBlockId } from '~/helpers/feedMapDeriveAssemble'
import {
  composeExtractPreview,
  composeSamplePreview,
  type SamplePreviewModel,
} from '~/helpers/feedMapSamplePreview'
import { sourceUrl, wellFor } from '~/helpers/feedMapSources'
import type {
  FeedMapTestPlan,
  SampleGuestMode,
  SampleGuestView,
} from '~/helpers/feedMapTestPlan'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'

export type ResolvePreviewState = {
  kind: 'page' | 'file'
  url: string
  extractHtml?: string
  mediaProxyUrl?: string
  contentType?: string
  durationSec?: number
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
  /** The well a file preview came from, so a dead media URL can be resolved again. */
  source?: SourceNode
  /** mediaProxyUrl was reused from enrich; its token may have expired (10 min on Django). */
  cached?: boolean
}

export type SampleGuestState = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
  model: SamplePreviewModel | null
  plan: FeedMapTestPlan | null
}

const IDLE_GUEST: SampleGuestState = { status: 'idle', model: null, plan: null }
const EXTRACT_FAILED = 'Could not extract this URL.'
const FILE_FAILED = 'Could not fetch this file.'

/**
 * The sample guest and the map rows' Preview: extract, file and assemble previews, the
 * per-well resolve errors, and Run test's plan (0115, 0116, 0123).
 */
export function useSampleGuest({
  sources,
  mappings,
  mappingsRef,
  deriveBag,
  busy,
  ensureSession,
  onToggleAssembleBlock,
}: {
  sources: SourceNode[]
  mappings: FieldMapping[]
  /** The map as last written, for a preview opened in the same tick as an edit. */
  mappingsRef: MutableRefObject<FieldMapping[]>
  deriveBag: Record<string, unknown>
  busy: boolean
  ensureSession: () => Promise<string | null>
  onToggleAssembleBlock: (id: AssembleBlockId) => void
}) {
  const [resolveErrors, setResolveErrors] = useState<Record<string, string>>({})
  const [resolvePreview, setResolvePreview] = useState<ResolvePreviewState | null>(null)
  const [sampleGuestOpen, setSampleGuestOpen] = useState(false)
  const [sampleGuestMode, setSampleGuestMode] = useState<SampleGuestMode>('extract')
  const [sampleGuestView, setSampleGuestView] = useState<SampleGuestView>('html')
  const [sampleGuest, setSampleGuest] = useState<SampleGuestState>(IDLE_GUEST)

  /**
   * What the guest and the file preview were last asked to show. A Preview's answer can take
   * seconds, so one that has been replaced meanwhile, or whose sample is gone, is dropped.
   */
  const guestTurn = useRef(0)
  const fileTurn = useRef(0)

  /**
   * Closes the guest and drops the previews and their errors: the sample or the map they showed is
   * gone, and the next item's sources have the same ids.
   */
  const clear = useCallback(() => {
    guestTurn.current += 1
    fileTurn.current += 1
    setResolveErrors({})
    setResolvePreview(null)
    setSampleGuestOpen(false)
    setSampleGuest(IDLE_GUEST)
  }, [])

  /** Run test opens the guest on Plan. */
  const openTestPlan = useCallback((model: SamplePreviewModel, plan: FeedMapTestPlan) => {
    guestTurn.current += 1
    setSampleGuestMode('test')
    setSampleGuestView('plan')
    setSampleGuestOpen(true)
    setSampleGuest({ status: 'ready', model, plan })
  }, [])

  const noteResolveError = useCallback((sourceId: string, message: string | null) => {
    setResolveErrors((prev) => {
      if (message) return { ...prev, [sourceId]: message }
      if (!(sourceId in prev)) return prev
      const next = { ...prev }
      delete next[sourceId]
      return next
    })
  }, [])

  /** Resolves a well's URL for Preview. No session, or a throw, is an error like the server's. */
  const resolveForPreview = useCallback(
    async (url: string, failed: string): Promise<Partial<FeedResolveResponse>> => {
      try {
        const token = await ensureSession()
        if (!token) return { error: 'Sign in to billing to preview.' }
        return await resolveFeedUrl(token, url)
      } catch (err) {
        return { error: err instanceof Error ? err.message : failed }
      }
    },
    [ensureSession],
  )

  const openExtractPreview = useCallback(
    async (source: SourceNode, options?: { force?: boolean }) => {
      const turn = ++guestTurn.current
      fileTurn.current += 1
      setSampleGuestMode('extract')
      setSampleGuestView('html')
      setSampleGuestOpen(true)
      setResolvePreview(null)
      const fail = (message: string, model: SamplePreviewModel | null = null) => {
        noteResolveError(source.id, message)
        setSampleGuest({ status: 'error', error: message, model, plan: null })
      }

      let extractHtml =
        !options?.force && typeof source.meta?.extractHtml === 'string'
          ? source.meta.extractHtml
          : ''
      const url = sourceUrl(source) || source.value || ''

      if (!extractHtml && url) {
        setSampleGuest({ status: 'loading', model: null, plan: null })
        const resolved = await resolveForPreview(url, EXTRACT_FAILED)
        if (turn !== guestTurn.current) return
        if (typeof resolved.extractHtml === 'string') extractHtml = resolved.extractHtml
        if (resolved.error && !extractHtml) return fail(resolved.error)
      }

      const model = composeExtractPreview({
        ...source,
        meta: { ...source.meta, extractHtml },
      })
      if (!model.storedHtml) return fail(EXTRACT_FAILED, model)
      noteResolveError(source.id, null)
      setSampleGuest({ status: 'ready', model, plan: null })
    },
    [noteResolveError, resolveForPreview],
  )

  const openResolvedFilePreview = useCallback(
    async (source: SourceNode, options?: { force?: boolean }) => {
      const turn = ++fileTurn.current
      const url = sourceUrl(source) || source.value || ''
      const fail = (message: string) => {
        noteResolveError(source.id, message)
        setResolvePreview({ kind: 'file', url, status: 'error', error: message })
      }
      let mediaProxyUrl =
        !options?.force && typeof source.meta?.mediaProxyUrl === 'string'
          ? source.meta.mediaProxyUrl
          : ''
      const cached = Boolean(mediaProxyUrl)
      let contentType =
        typeof source.meta?.contentType === 'string' ? source.meta.contentType : undefined
      let durationSec =
        typeof source.meta?.durationSec === 'number' ? source.meta.durationSec : undefined

      if (!mediaProxyUrl && url) {
        setResolvePreview({ kind: 'file', url, status: 'loading' })
        const resolved = await resolveForPreview(url, FILE_FAILED)
        if (turn !== fileTurn.current) return
        if (resolved.error && !resolved.mediaProxyUrl) return fail(resolved.error)
        mediaProxyUrl = typeof resolved.mediaProxyUrl === 'string' ? resolved.mediaProxyUrl : ''
        contentType = resolved.contentType || contentType
        durationSec =
          typeof resolved.durationSec === 'number' ? resolved.durationSec : durationSec
      }

      if (!mediaProxyUrl) return fail(FILE_FAILED)
      noteResolveError(source.id, null)
      setResolvePreview({
        kind: 'file',
        url,
        mediaProxyUrl: resolveMediaAbsoluteUrl(mediaProxyUrl),
        contentType,
        durationSec,
        status: 'ready',
        source,
        cached,
      })
    },
    [noteResolveError, resolveForPreview],
  )

  // The media element couldn't load mediaProxyUrl. A token reused from enrich has likely
  // expired, so resolve once more; a fresh one failing is a real failure.
  const onFilePreviewMediaError = useCallback(() => {
    const current = resolvePreview
    if (current?.kind !== 'file' || current.status !== 'ready') return
    if (current.cached && current.source) {
      void openResolvedFilePreview(current.source, { force: true })
      return
    }
    if (current.source) noteResolveError(current.source.id, FILE_FAILED)
    setResolvePreview({ ...current, mediaProxyUrl: undefined, status: 'error', error: FILE_FAILED })
  }, [noteResolveError, openResolvedFilePreview, resolvePreview])

  const openAssemblePreview = useCallback(() => {
    guestTurn.current += 1
    const model = composeSamplePreview(sources, mappingsRef.current, POST_FEED_MAP_TARGETS)
    setSampleGuestMode('extract')
    setSampleGuestView('page')
    setSampleGuestOpen(true)
    setSampleGuest({
      status: model.storedHtml ? 'ready' : 'error',
      error: model.storedHtml ? undefined : 'Nothing to assemble on this sample.',
      model,
      plan: null,
    })
  }, [mappingsRef, sources])

  const renderRowAccessory = useCallback(
    (row: FieldMapperRow) => {
      const resolve = row.mapping?.resolve
      if (resolve !== 'extract' && resolve !== 'file' && resolve !== 'assemble') return null
      const well = row.mapping
        ? wellFor(row.mapping, sources) ?? row.source ?? null
        : row.source ?? null
      const failed = well ? Boolean(resolveErrors[well.id]) : false
      return (
        <button
          type="button"
          disabled={busy}
          className="imprint-mapper__preview"
          onClick={() => {
            if (resolve === 'assemble') {
              openAssemblePreview()
              return
            }
            if (!well) return
            if (resolve === 'extract') {
              void openExtractPreview(well, { force: failed })
            } else {
              void openResolvedFilePreview(well, { force: failed })
            }
          }}
        >
          {failed ? 'Retry' : 'Preview'}
        </button>
      )
    },
    [
      busy,
      openAssemblePreview,
      openExtractPreview,
      openResolvedFilePreview,
      resolveErrors,
      sources,
    ],
  )

  const renderRowExpansion = useCallback(
    (row: FieldMapperRow) => {
      if (row.target?.name === 'slug') {
        return <SlugFact mapping={row.mapping} bag={deriveBag} />
      }
      if (row.mapping?.resolve === 'assemble') {
        return (
          <AssembleStack
            mappings={mappings}
            sources={sources}
            bag={deriveBag}
            disabled={busy}
            onToggleBlock={onToggleAssembleBlock}
          />
        )
      }
      const well = row.mapping
        ? wellFor(row.mapping, sources) ?? row.source ?? null
        : null
      const fail = well ? resolveErrors[well.id] : undefined
      if (
        fail &&
        (row.mapping?.resolve === 'extract' || row.mapping?.resolve === 'file')
      ) {
        return <p className="imprint-assemble__fact">{fail}</p>
      }
      return null
    },
    [busy, deriveBag, mappings, onToggleAssembleBlock, resolveErrors, sources],
  )

  return {
    guest: {
      open: sampleGuestOpen,
      onOpenChange: setSampleGuestOpen,
      mode: sampleGuestMode,
      view: sampleGuestView,
      onViewChange: setSampleGuestView,
      ...sampleGuest,
    },
    resolvePreview,
    onFilePreviewMediaError,
    renderRowAccessory,
    renderRowExpansion,
    clear,
    openTestPlan,
  }
}
