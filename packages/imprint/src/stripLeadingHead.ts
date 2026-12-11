/**
 * Strip leading title / dek / feature twins from post body HTML before typesetting.
 * See docs/imprint/decisions/0093-compositor-owns-the-head.md
 * (render-time only; ingest keeps archival html — 0119).
 * Only strips from the start of the document; stops at the first non-matching node.
 *
 * Parses with parse5, the spec's parser, as `archive.ts` does; its matching stays looser than
 * `archiveBody`'s, which 0178 keeps for writes.
 */
import { defaultTreeAdapter, parse, serialize } from 'parse5'
import type { DefaultTreeAdapterMap } from 'parse5'

type ChildNode = DefaultTreeAdapterMap['childNode']
type Element = DefaultTreeAdapterMap['element']

export type StripLeadingHeadOptions = {
  title?: string
  summary?: string
  featureImage?: string
  /** Reserved for relative URL resolution if matching is tightened later */
  baseUrl?: string
}

function normalizeTextForDedup(s: string): string {
  return s
    .trim()
    .replace(/''/g, "'")
    .replace(/[\u2018\u2019\u201A]/g, "'")
}

const isElement = (node: ChildNode): node is Element => defaultTreeAdapter.isElementNode(node)

/** An element's `textContent`. */
const textOf = (node: ChildNode): string => {
  if (defaultTreeAdapter.isTextNode(node)) return node.value
  return isElement(node) ? node.childNodes.map(textOf).join('') : ''
}

const descendants = (el: Element): Element[] =>
  el.childNodes.filter(isElement).flatMap((child) => [child, ...descendants(child)])

/** A twin is an element whose whole text is the field (0093), not one that starts with it or that it starts with. */
const textMatches = (element: Element, target: string): boolean => {
  const elText = normalizeTextForDedup(textOf(element))
  const want = normalizeTextForDedup(target)
  if (!want) return false
  return elText === want
}

/** No text and nothing but `<br>` inside: passed over and kept, so it never matches or ends the prefix. */
const isEmptyElement = (el: Element): boolean =>
  normalizeTextForDedup(textOf(el)) === '' && descendants(el).every((child) => child.tagName === 'br')

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])

/** The `<body>` of the document `html` is, or that wraps it when it is a fragment. */
function parseBody(html: string): Element | null {
  const lower = html.toLowerCase()
  const doc = parse(
    lower.startsWith('<!doctype') || lower.startsWith('<html')
      ? html
      : `<!DOCTYPE html><html><body>${html}</body></html>`,
  )
  const root = doc.childNodes.find((n): n is Element => isElement(n) && n.tagName === 'html')
  return root?.childNodes.find((n): n is Element => isElement(n) && n.tagName === 'body') ?? null
}

/**
 * @param html — post body HTML. Not a sanitizer: pass the result through `sanitizeHtml`.
 */
export function stripLeadingHead(html: string, options: StripLeadingHeadOptions): string {
  const { title, summary, featureImage } = options
  if (!title && !summary && !featureImage) return html

  const trimmed = html.trim()
  if (!trimmed) return html

  const body = parseBody(trimmed)
  if (!body) return html
  if (!serialize(body).trim()) return html

  const isDuplicateFeaturedNode = (el: Element): boolean => {
    if (!featureImage) return false
    // Compositor owns the feature slot. Seed often rematerializes featureImage and body
    // imgs to different Arweave txs, so URL equality is not required for a leading hero.
    if (el.tagName === 'figure' || el.tagName === 'picture' || el.tagName === 'img') {
      return el.tagName === 'img' || descendants(el).some((child) => child.tagName === 'img')
    }
    return false
  }

  const isDuplicateTitleNode = (el: Element): boolean =>
    !!title && HEADINGS.has(el.tagName) && textMatches(el, title)

  const isDuplicateSummaryNode = (el: Element): boolean =>
    !!summary && el.tagName === 'p' && textMatches(el, summary)

  const nodes = body.childNodes
  const keptEmpty: ChildNode[] = []
  let at = 0
  for (; at < nodes.length; at++) {
    const node = nodes[at]!
    if (defaultTreeAdapter.isTextNode(node) && node.value.trim() === '') continue
    if (!isElement(node)) break
    if (isDuplicateFeaturedNode(node) || isDuplicateTitleNode(node) || isDuplicateSummaryNode(node)) continue
    if (!isEmptyElement(node)) break
    keptEmpty.push(node)
  }
  body.childNodes = [...keptEmpty, ...nodes.slice(at)]

  const after = serialize(body).trim()
  if (after === '') return html

  return after
}
