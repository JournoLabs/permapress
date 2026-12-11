import { useEffect, useMemo, useState } from 'react'
import type { IItem } from '@seedprotocol/sdk'

const DISPLAY_WAIT_MS = 12_000

// Reading `getService().getSnapshot().context.propertyInstances` reaches into Seed's item actor,
// because `useItems` has no supported "scalars loaded" signal. Remove it when Seed ships one:
// "Change request: `useItems` should say when a listed item's scalars have loaded". useListItemsDisplayReady.test.ts pins the shape.
//
// Items are read through `as unknown as`: a direct cast relates IItem's actor types to these
// shapes, which is costly enough in tsc to push later Item checks past its instantiation limit.
function propertyInstanceString(item: IItem<any>, propertyName: string): string {
  const svc = (item as unknown as { getService?: () => { getSnapshot?: () => unknown } }).getService?.()
  const snap = svc?.getSnapshot?.() as
    | { context?: { propertyInstances?: Map<string, { value?: unknown }> } }
    | undefined
  const raw = snap?.context?.propertyInstances?.get(propertyName)?.value
  return typeof raw === 'string' ? raw.trim() : ''
}

function tiptapDocHasNonEmptyText(node: unknown): boolean {
  if (node == null || typeof node !== 'object') return false
  const n = node as { type?: string; text?: string; content?: unknown[] }
  if (typeof n.text === 'string' && n.text.trim().length > 0) return true
  if (!Array.isArray(n.content)) return false
  return n.content.some((c) => tiptapDocHasNonEmptyText(c))
}

export function postHasEasDisplaySignal(item: IItem<any>): boolean {
  const t = typeof item.title === 'string' ? item.title.trim() : ''
  const s = typeof item.summary === 'string' ? item.summary.trim() : ''
  if (t || s) return true
  if (propertyInstanceString(item, 'title') || propertyInstanceString(item, 'summary')) return true

  const html = (item as { html?: unknown }).html
  if (typeof html === 'string' && html.trim().length > 0) return true
  const htmlInst = propertyInstanceString(item, 'html')
  if (htmlInst) return true
  // TipTap JSON: do not treat `{}` or an empty doc as “ready” (that caused displayReady while title/summary were still empty).
  if (html && typeof html === 'object' && !Array.isArray(html)) {
    return tiptapDocHasNonEmptyText(html)
  }
  return false
}

export function publicationHasEasDisplaySignal(item: IItem<any>): boolean {
  const p = item as { name?: string; description?: string; url?: string }
  const n = typeof p.name === 'string' ? p.name.trim() : ''
  const d = typeof p.description === 'string' ? p.description.trim() : ''
  const u = typeof p.url === 'string' ? p.url.trim() : ''
  if (n || d || u) return true
  if (
    propertyInstanceString(item, 'name') ||
    propertyInstanceString(item, 'description') ||
    propertyInstanceString(item, 'url')
  ) {
    return true
  }
  // List UI shows logo from `logo`; allow unblock when logo URL is already on the item machine.
  return Boolean(propertyInstanceString(item, 'logo'))
}

type ListModel = 'Post' | 'Publication' | 'Portfolio'

/**
 * EAS-backed rows can surface from `useItems` while the item actor stays `idle` and scalars are still empty
 * (context updates do not drive `useItem` / `useItems` loading flags). Subscribes to each published item's
 * service so we re-check accessors when metadata arrives; falls back after {@link DISPLAY_WAIT_MS}.
 *
 * Returns the rows that can be drawn now and how many are still waiting. A list draws `readyItems` and
 * reports `pendingCount` in its status line (0164): one late row never hides the rows already on screen.
 */
export function useListItemsDisplayReady(
  items: IItem<any>[],
  modelName: ListModel,
): { readyItems: IItem<any>[]; pendingCount: number } {
  const [tick, setTick] = useState(0)
  const [timedOut, setTimedOut] = useState(false)

  const check = modelName === 'Post' ? postHasEasDisplaySignal : publicationHasEasDisplaySignal
  const needsWait = useMemo(() => {
    if (!items.length) return false
    return items.some((i) => Boolean(i.seedUid) && !check(i))
  }, [items, check])

  // Only depend on `needsWait`, not `items`: `useItems` often returns a new array reference on each
  // live-query/React Query refresh; including `items` here cleared the timeout every time and the UI
  // could stay on "Loading…" forever.
  useEffect(() => {
    if (!needsWait) {
      setTimedOut(false)
      return
    }
    setTimedOut(false)
    const id = setTimeout(() => setTimedOut(true), DISPLAY_WAIT_MS)
    return () => clearTimeout(id)
  }, [needsWait])

  useEffect(() => {
    if (timedOut || !needsWait) return
    const cleanups: Array<() => void> = []
    for (const item of items) {
      if (!item.seedUid) continue
      const getService = (item as unknown as { getService?: () => { subscribe: (fn: () => void) => { unsubscribe: () => void } } })
        .getService
      if (!getService) continue
      const sub = getService().subscribe(() => setTick((n) => n + 1))
      cleanups.push(() => sub.unsubscribe())
    }
    return () => cleanups.forEach((fn) => fn())
  }, [items, timedOut, needsWait])

  return useMemo(() => {
    if (!needsWait || timedOut) return { readyItems: items, pendingCount: 0 }
    const readyItems = items.filter((i) => !i.seedUid || check(i))
    return { readyItems, pendingCount: items.length - readyItems.length }
  }, [items, check, needsWait, timedOut, tick])
}
