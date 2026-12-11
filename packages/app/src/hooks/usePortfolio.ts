/**
 * Portfolio sections and clips through the SDK (0205). The hooks return Seed items in list order,
 * not copies of their values; edits go through `helpers/portfolioLists.ts`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useItemProperty, useItems, useLiveQuery } from '@seedprotocol/react'
import { BaseDb, Item, metadata, type IItem } from '@seedprotocol/sdk'
import { inArray } from 'drizzle-orm'
import { portfolioSectionFields } from '@permapress/imprint'
import {
  collectPortfolioPublishGraph,
  entryNamesItem,
  orderByList,
  sortSectionClips,
  type ListItem,
} from '~/helpers/portfolioLists'
import { portfolioStore } from '~/helpers/portfolioStore'
import { relationIds } from '~/helpers/relationIds'
import { PUBLISH_PENDING_DIFF_REFRESH_EVENT } from '~/helpers/requestPublishPendingDiffRefresh'
import { perfCount, perfSpan, usePerfCountChanges, usePerfTrace } from '~/helpers/perfProfile'

type ItemRef = Pick<ListItem, 'seedLocalId' | 'seedUid'> | null | undefined

/**
 * Holds items this hook keeps in state after looking them up. Since Seed 0.7.10 an item nothing
 * holds unloads a minute after its lookup, and writing to or publishing it then throws
 * `EntityUnloadedError`. An item already stopped can't be held; `onStopped` gets those, so the
 * caller can look them up again.
 */
function useHoldItems(items: readonly IItem<any>[], onStopped?: (stopped: IItem<any>[]) => void): void {
  const onStoppedRef = useRef(onStopped)
  useEffect(() => {
    onStoppedRef.current = onStopped
  })
  useEffect(() => {
    const held: IItem<any>[] = []
    const stopped: IItem<any>[] = []
    for (const item of items) (Item.retain(item) ? held : stopped).push(item)
    if (stopped.length) onStoppedRef.current?.(stopped)
    return () => held.forEach((item) => item.unload())
  }, [items])
}

function useListIds(item: ItemRef, propertyName: string): string[] {
  const { property } = useItemProperty({
    seedLocalId: item?.seedLocalId || undefined,
    seedUid: item?.seedUid,
    propertyName,
  })
  const value = property?.value
  return useMemo(() => relationIds(value), [value])
}

function useModelItems(modelName: 'PortfolioSection' | 'PortfolioClip'): IItem<any>[] {
  /** `includeEas: true` lists all local seeds of the model, drafts included (as PortfoliosPage). */
  const { items, isLoading } = useItems({ modelName, includeEas: true, addressFilter: 'owned' })
  usePerfTrace(`useItems(${modelName}).isLoading`, isLoading)
  // Every list hook holds its own useItems; count how often each one hands back a new array.
  usePerfCountChanges(`useItems(${modelName}) new array`, items)
  return items ?? []
}

/**
 * The items a list names. `useItems` can miss an item created a moment ago (seen in Phase 2: a
 * clip added to a section stayed out of the list until the page remounted), so any id it hasn't
 * returned is loaded on its own.
 */
/** `label` names the calling hook in the profile: which lists fetch the same missing items. */
function useListedItems(
  modelName: 'PortfolioSection' | 'PortfolioClip',
  ids: string[],
  label: string,
): IItem<any>[] {
  const all = useModelItems(modelName)
  const [extra, setExtra] = useState<IItem<any>[]>([])
  // `useItems` holds what it lists; these come from `find`, which holds nothing.
  useHoldItems(extra, (stopped) => setExtra((prev) => prev.filter((i) => !stopped.includes(i))))
  const missing = ids.filter(
    (id) => !all.some((i) => entryNamesItem(id, i)) && !extra.some((i) => entryNamesItem(id, i)),
  )
  const missingKey = missing.join(',')
  useEffect(() => {
    if (!missingKey) return
    let cancelled = false
    const end = perfSpan(`listedItems.loadMissing(${modelName})`, {
      label,
      count: missingKey.split(',').length,
      listed: ids.length,
      fromUseItems: all.length,
    })
    void Promise.all(missingKey.split(',').map((id) => portfolioStore.find(modelName, id)))
      .then((found) => {
        end({ detail: { cancelled } })
        if (cancelled) return
        const loaded = found.filter((i): i is IItem<any> => !!i)
        if (loaded.length) setExtra((prev) => [...prev, ...loaded])
      })
      .catch((err) => {
        end({ error: true })
        console.warn('Loading listed portfolio items failed', err)
      })
    return () => {
      cancelled = true
    }
    // `ids` and `all` are read for the profile only; the fetch depends on what's missing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey, modelName, label])
  return useMemo(() => [...all, ...extra.filter((e) => !all.some((i) => i.seedLocalId === e.seedLocalId))], [all, extra])
}

/** The portfolio's sections, in its order. */
export function usePortfolioSections(portfolio: ItemRef) {
  const ids = useListIds(portfolio, 'sections')
  const all = useListedItems('PortfolioSection', ids, 'sections')
  const sections = useMemo(() => orderByList(ids, all), [ids, all])
  return { sections, ids }
}

/** The ids a section lists, without loading the clips: a tab's count. */
export function useSectionClipIds(section: ItemRef): string[] {
  return useListIds(section, 'clips')
}

/**
 * A section's clips: when its order is `date`, drafts on top as added, then newest first (0197,
 * 0200); else in its list order.
 */
export function useSectionClips(section: ItemRef) {
  const ids = useListIds(section, 'clips')
  const { property: orderProperty } = useItemProperty({
    seedLocalId: section?.seedLocalId || undefined,
    seedUid: section?.seedUid,
    propertyName: 'order',
  })
  const order = orderProperty?.value
  const all = useListedItems('PortfolioClip', ids, 'sectionClips')
  const clips = useMemo(
    () =>
      sortSectionClips(
        orderByList(ids, all),
        order,
        (clip) => (clip as { datePublished?: unknown }).datePublished,
        (clip) => !clip.seedUid,
      ),
    [ids, all, order],
  )
  return { clips, ids, order: typeof order === 'string' ? order : undefined }
}

/**
 * A section's name, view and order, mapped by `portfolioSectionFields` as the site maps a section
 * record. The view is stored as `layout` (0209); a section that still holds `view` reads as List.
 */
export function useSectionFields(section: ItemRef) {
  const ids = { seedLocalId: section?.seedLocalId || undefined, seedUid: section?.seedUid }
  const { property: name } = useItemProperty({ ...ids, propertyName: 'name' })
  const { property: layout } = useItemProperty({ ...ids, propertyName: 'layout' })
  const { property: order } = useItemProperty({ ...ids, propertyName: 'order' })
  const fields = portfolioSectionFields({ name: name?.value, layout: layout?.value, order: order?.value })
  return { name: fields.name, view: fields.view, order: fields.order }
}

/** Featured clips, in the portfolio's order (at most three). */
export function useFeaturedClips(portfolio: ItemRef) {
  const ids = useListIds(portfolio, 'featured')
  const all = useListedItems('PortfolioClip', ids, 'featured')
  const clips = useMemo(() => orderByList(ids, all), [ids, all])
  return { clips, ids }
}

type PublishGraphState = {
  editedPublished: IItem<any>[]
  editedPublishedChangeCount: number
  childLocalIds: string[]
}

const emptyGraph: PublishGraphState = {
  editedPublished: [],
  editedPublishedChangeCount: 0,
  childLocalIds: [],
}

/**
 * Published sections and clips with pending changes. The SDK's Publish skips them (it publishes
 * related drafts only), so the portfolio's head counts them, its estimate includes them, and
 * Publish runs them first. Goes away when seed-publish-dirty-graph.md ships.
 *
 * A new refresh aborts the one under way. With `hold` set (the portfolio's Publish is running),
 * metadata changes don't refresh: a Publish writes metadata many times, each walk then waits
 * seconds per child on the same database, and nothing reads the count until it finishes. The
 * first change seen while held refreshes once on release.
 */
export function usePortfolioPublishGraph(
  portfolio: IItem<any> | null | undefined,
  { hold = false }: { hold?: boolean } = {},
) {
  const [state, setState] = useState<PublishGraphState>(emptyGraph)
  const [loading, setLoading] = useState(true)
  const runRef = useRef<AbortController | null>(null)

  const refresh = useCallback(async (reason = 'call') => {
    runRef.current?.abort()
    const run = new AbortController()
    runRef.current = run
    perfCount(`publishGraph.refresh(${reason})`)
    if (!portfolio) {
      setState(emptyGraph)
      setLoading(false)
      return
    }
    const end = perfSpan('publishGraph.collect', { reason })
    // The walk can outlast the unload grace, so it holds what it finds until it returns; the
    // grace that starts on release covers the moment before useHoldItems takes its own holds.
    const walked: IItem<any>[] = []
    const store: typeof portfolioStore = {
      ...portfolioStore,
      find: async (modelName, id) => {
        const item = await portfolioStore.find(modelName, id)
        if (item && Item.retain(item as IItem<any>)) walked.push(item as IItem<any>)
        return item
      },
    }
    try {
      const graph = await collectPortfolioPublishGraph(store, portfolio, run.signal)
      end({ detail: { sections: graph.sections.length, clips: graph.clips.length } })
      if (run.signal.aborted) return
      setState({
        editedPublished: graph.editedPublished as IItem<any>[],
        editedPublishedChangeCount: graph.editedPublishedChangeCount,
        childLocalIds: [...graph.sections, ...graph.clips]
          .map((i) => i.seedLocalId)
          .filter((id): id is string => !!id),
      })
    } catch (err) {
      if (run.signal.aborted) {
        end({ detail: { aborted: true } })
        return
      }
      end({ error: true })
      console.warn('usePortfolioPublishGraph', err)
      setState(emptyGraph)
    } finally {
      walked.forEach((item) => item.unload())
      if (!run.signal.aborted) setLoading(false)
    }
  }, [portfolio])

  useEffect(() => {
    void refresh('portfolio')
  }, [refresh])

  useEffect(() => () => runRef.current?.abort(), [])

  // Publish runs these first, possibly minutes after the walk found them.
  useHoldItems(state.editedPublished, () => void refresh('stopped'))

  // Any metadata change on the portfolio or a child (an edit, or a uid written after a Publish).
  const watchedLocalIds = useMemo(
    () => [portfolio?.seedLocalId, ...state.childLocalIds].filter((id): id is string => !!id).sort(),
    [portfolio?.seedLocalId, state.childLocalIds],
  )
  const watchedKey = watchedLocalIds.join(',')
  const metadataQuery = useMemo(() => {
    if (!watchedKey || !BaseDb.isAppDbReady()) return null
    const db = BaseDb.getAppDb()
    if (!db) return null
    return db.select().from(metadata).where(inArray(metadata.seedLocalId, watchedKey.split(',')))
  }, [watchedKey])
  const rows = useLiveQuery(metadataQuery)
  const fingerprint = useMemo(
    () =>
      (rows ?? [])
        .map((r) => {
          const row = r as { localId?: string | null; uid?: string | null }
          return `${row.localId ?? ''}\0${row.uid ?? ''}`
        })
        .sort()
        .join('|'),
    [rows],
  )
  const rowsLoaded = rows !== undefined
  /** The fingerprint the last metadata refresh ran for; while held, changes wait here. */
  const refreshedForRef = useRef<string | null>(null)
  const heldRef = useRef(false)
  useEffect(() => {
    if (!rowsLoaded || refreshedForRef.current === fingerprint) return
    if (hold) {
      if (!heldRef.current) perfCount('publishGraph.held(metadata)')
      heldRef.current = true
      return
    }
    refreshedForRef.current = fingerprint
    void refresh(heldRef.current ? 'released' : 'metadata')
    heldRef.current = false
  }, [rowsLoaded, fingerprint, hold, refresh])

  useEffect(() => {
    const onRefresh = () => void refresh('event')
    window.addEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PUBLISH_PENDING_DIFF_REFRESH_EVENT, onRefresh)
  }, [refresh])

  return {
    editedPublished: state.editedPublished,
    editedPublishedChangeCount: state.editedPublishedChangeCount,
    loading,
    refresh,
  }
}
