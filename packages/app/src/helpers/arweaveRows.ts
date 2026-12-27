import { isPublisherHttpUrl, publisherImageUrls } from '~/helpers/feedMapSources'

export const FILE_PROPERTIES = ['featureImage', 'audio', 'video'] as const
export type FileProperty = (typeof FILE_PROPERTIES)[number]

export type StoredFile = { property: FileProperty; url: string }

export type ArweaveRow = {
  kind: string
  detail: string
  fact: string
  /** The size or the file name alone. */
  short: string
}

function filenameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname
    const last = path.split('/').filter(Boolean).pop()
    return last ? decodeURIComponent(last) : url
  } catch {
    return url
  }
}

function formatObservedBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${Math.round(bytes / 1024)} KB`
}

function fileRow(kind: string, url: string): ArweaveRow {
  const name = filenameFromUrl(url)
  return {
    kind,
    detail: isPublisherHttpUrl(url) ? `${name} · still at the publisher` : name,
    fact: 'would upload',
    short: name,
  }
}

/** What a post would store: the text with its size, each file, then images in the body. An address appears once. */
export function arweaveRows(storedHtml: string, files: StoredFile[]): ArweaveRow[] {
  const rows: ArweaveRow[] = []
  if (storedHtml) {
    const size = formatObservedBytes(new TextEncoder().encode(storedHtml).length)
    rows.push({ kind: 'html', detail: `Stored field after sanitize · ${size}`, fact: 'would upload', short: size })
  }
  const seen = new Set<string>()
  const add = (kind: string, url: string) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    rows.push(fileRow(kind, url))
  }
  for (const file of files) add(file.property, file.url)
  for (const src of publisherImageUrls(storedHtml)) add('inline image', src)
  return rows
}

/** The files a server's bag names by address. */
export function filesInBag(bag: Record<string, unknown>): StoredFile[] {
  return FILE_PROPERTIES.flatMap((property) => {
    const url = fileAddress(bag[property])
    return url ? [{ property, url }] : []
  })
}

/** A bag's file value as its http(s) address, or ''. */
export function fileAddress(value: unknown): string {
  const raw = value && typeof value === 'object' ? (value as { url?: unknown }).url : value
  const url = typeof raw === 'string' ? raw.trim() : ''
  return /^https?:\/\//i.test(url) ? url : ''
}
