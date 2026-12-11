/**
 * The archive document stored in a Post's `html`: a microformats2 h-entry whose
 * `e-content` is the body. See docs/imprint/decisions/0174-html-is-an-h-entry.md and
 * 0177-the-archive-is-written-by-the-spec.md.
 *
 * `assembleArchive` writes it; `extractBody` reads the body back out of it, or out of
 * an archive another client wrote. Both parse with parse5, which is the HTML spec's
 * parser, so a browser reading the bytes on Arweave builds the tree we wrote.
 *
 * permapress-api's feed-ingest sidecar runs a bundled copy of this file
 * (scripts/gen-derive-assemble-parity.ts writes it), so the SPA and Auto-publish write
 * the same bytes. Keep its only dependency parse5.
 */
import { defaultTreeAdapter, html as parse5Html, parse, parseFragment, serialize } from 'parse5'
import type { DefaultTreeAdapterMap } from 'parse5'

type ParentNode = DefaultTreeAdapterMap['parentNode']
type ChildNode = DefaultTreeAdapterMap['childNode']
type Element = DefaultTreeAdapterMap['element']
type Template = DefaultTreeAdapterMap['template']

export type ArchiveHead = {
  /** Headline block (`p-name`). */
  title?: string
  /** Dek block (`p-summary`). */
  summary?: string
  /** Byline names, each an `h-card` (`p-author`). */
  authors?: string[]
  /** Byline date (`dt-published`), as stored on the Post. */
  datePublished?: string
  /** Feature block (`u-featured`): the image URL. */
  featureImage?: string
}

/** Where `extractBody` found the body, most to least certain (0174 §3). */
export type ArchiveBodySource = 'e-content' | 'articleBody' | 'article' | 'fragment'

export type ExtractedBody = {
  html: string
  from: ArchiveBodySource
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

/** Byline date: "12 March 2026", in UTC. Unparseable input prints as given. */
export function formatArchiveDate(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const ms = Date.parse(trimmed)
  if (Number.isNaN(ms)) return trimmed
  const date = new Date(ms)
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** HTML's whitespace only. `String.trim` also strips characters HTML treats as text. */
export const asciiTrim = (s: string): string => s.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, '')

const PARSE_OPTIONS = { scriptingEnabled: true }

let divContext: Element | undefined

/** Parse as the children of a `<div>` — where the body sits in the archive. */
function parseInDiv(markup: string): ParentNode {
  divContext ??= defaultTreeAdapter.createElement('div', parse5Html.NS.HTML, [])
  return parseFragment(divContext, markup, PARSE_OPTIONS)
}

const isElement = (node: ChildNode): node is Element => defaultTreeAdapter.isElementNode(node)

const isHtml = (el: Element): boolean => el.namespaceURI === parse5Html.NS.HTML

const NEWLINE_EATERS = new Set(['pre', 'textarea', 'listing'])

/**
 * The parser drops one newline at the start of `pre`, `textarea` and `listing`, and the
 * serializer does not write it back. Restore it, so a write and a read are the same bytes.
 */
function keepLeadingNewlines(node: ParentNode): void {
  for (const child of node.childNodes) {
    if (!isElement(child)) continue
    const first = child.childNodes[0]
    if (
      NEWLINE_EATERS.has(child.tagName) &&
      isHtml(child) &&
      first &&
      defaultTreeAdapter.isTextNode(first) &&
      first.value.startsWith('\n')
    ) {
      first.value = `\n${first.value}`
    }
    keepLeadingNewlines(
      child.tagName === 'template' ? defaultTreeAdapter.getTemplateContent(child as Template) : child,
    )
  }
}

function serializeChildren(node: ParentNode): string {
  keepLeadingNewlines(node)
  return asciiTrim(serialize(node))
}

/**
 * The two elements whose serialization does not parse back to themselves (0177):
 * `plaintext` swallows everything after it, closers included, so it becomes the `pre` it
 * renders as; `noscript` is text to a reader with scripting and markup to one without, so
 * it is dropped.
 */
function makePortable(node: ParentNode): void {
  node.childNodes = node.childNodes.filter(
    (child) => !(isElement(child) && child.tagName === 'noscript' && isHtml(child)),
  )
  for (const child of node.childNodes) {
    if (!isElement(child)) continue
    if (child.tagName === 'plaintext' && isHtml(child)) {
      child.tagName = 'pre'
      child.nodeName = 'pre'
    }
    makePortable(child.tagName === 'template' ? defaultTreeAdapter.getTemplateContent(child as Template) : child)
  }
}

function parseAndSerialize(markup: string): string {
  const fragment = parseInDiv(markup)
  makePortable(fragment)
  return serializeChildren(fragment)
}

/**
 * The body as it is stored: parsed as the children of a `<div>` by the spec's parser and
 * serialized, trimmed of HTML whitespace, until that no longer changes it. One pass is
 * not always enough: a table can foster-parent an `<h1>` into an `<h2>`, which parses
 * back as siblings. At the fixed point a reader that follows the spec builds exactly the
 * tree we serialized, so nothing in the body can close an element around it.
 */
export function normalizeFragment(markup: string): string {
  let current = parseAndSerialize(asciiTrim(markup))
  for (let pass = 0; pass < 8; pass++) {
    const next = parseAndSerialize(current)
    if (next === current) return current
    current = next
  }
  return current
}

function bylineHtml(authors: string[], datePublished: string): string {
  const names = authors
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => `<span class="p-author h-card">${escapeHtml(name)}</span>`)
    .join(', ')
  const printed = formatArchiveDate(datePublished)
  let date = ''
  if (printed) {
    const ms = Date.parse(datePublished.trim())
    const datetime = Number.isNaN(ms) ? '' : ` datetime="${new Date(ms).toISOString()}"`
    date = `<time class="dt-published"${datetime}>${escapeHtml(printed)}</time>`
  }
  if (names && date) return `${names} · ${date}`
  return names || date
}

/**
 * Write the archive document. Head blocks print in 0127's fixed order and only when their
 * field is non-empty; with none, there is no `<header>`. The body goes in `e-content`
 * as `normalizeFragment` returns it.
 */
export function assembleArchive(head: ArchiveHead, bodyHtml: string): string {
  const blocks: string[] = []
  const title = head.title?.trim()
  if (title) blocks.push(`<h1 class="p-name">${escapeHtml(title)}</h1>`)
  const summary = head.summary?.trim()
  if (summary) blocks.push(`<p class="p-summary">${escapeHtml(summary)}</p>`)
  const byline = bylineHtml(head.authors ?? [], head.datePublished ?? '')
  if (byline) blocks.push(`<p>${byline}</p>`)
  const feature = head.featureImage?.trim()
  if (feature) {
    blocks.push(`<figure><img class="u-featured" src="${escapeHtml(feature)}" alt=""></figure>`)
  }

  const parts = ['<article class="h-entry">']
  if (blocks.length) parts.push('<header>', ...blocks, '</header>')
  parts.push(`<div class="e-content">${normalizeFragment(bodyHtml)}</div>`, '</article>')
  return parts.join('\n')
}

function attr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name === name)?.value
}

function hasClass(el: Element, name: string): boolean {
  return (attr(el, 'class') ?? '').split(/[ \t\n\r\f]+/).includes(name)
}

/** An element that starts a microformats2 object of its own (`h-entry`, `h-card`, `h-cite`…). */
function isMicroformatRoot(el: Element): boolean {
  return (attr(el, 'class') ?? '')
    .split(/[ \t\n\r\f]+/)
    .some((c) => /^h-[a-z0-9]+(-[a-z0-9]+)*$/.test(c))
}

function elementChildren(node: ParentNode): Element[] {
  return node.childNodes.filter(isElement)
}

function firstElement(root: ParentNode, match: (el: Element) => boolean): Element | null {
  for (const child of elementChildren(root)) {
    if (match(child)) return child
    const found = firstElement(child, match)
    if (found) return found
  }
  return null
}

/**
 * The entry's own `e-content`: the first one under the h-entry that is not inside a
 * nested microformat. An h-entry quoted in the body keeps its `e-content` to itself.
 */
function ownEContent(entry: Element): Element | null {
  for (const child of elementChildren(entry)) {
    if (hasClass(child, 'e-content')) return child
    if (isMicroformatRoot(child)) continue
    const found = ownEContent(child)
    if (found) return found
  }
  return null
}

/** Articles not inside another article. */
function outermostArticles(root: ParentNode): Element[] {
  const found: Element[] = []
  for (const child of elementChildren(root)) {
    if (child.tagName === 'article') found.push(child)
    else found.push(...outermostArticles(child))
  }
  return found
}

/** A whole document parses as one; anything else as the children of a `<div>`. */
function parseArchive(markup: string): ParentNode {
  if (!/^[ \t\n\r\f]*(<!doctype|<html[ \t\n\r\f>])/i.test(markup)) return parseInDiv(markup)
  const doc = parse(markup, PARSE_OPTIONS)
  const htmlEl = elementChildren(doc).find((el) => el.tagName === 'html')
  return (htmlEl && elementChildren(htmlEl).find((el) => el.tagName === 'body')) ?? doc
}

/**
 * Read the body out of an archive document, in 0174's order: the outermost h-entry's
 * `e-content`, then `[itemprop=articleBody]`, then a lone outermost `<article>` minus its
 * direct `<header>` and `<footer>`, then the whole fragment.
 *
 * For an archive `assembleArchive` wrote, the result is the stored body byte for byte.
 * Takes raw or sanitized HTML; sanitize the result before typesetting it. Does not strip
 * leading head twins — a compositor that draws the head still does that (0093).
 */
export function extractBody(markup: string): ExtractedBody {
  const root = parseArchive(asciiTrim(markup))

  const entry = firstElement(root, (el) => hasClass(el, 'h-entry'))
  const content = entry ? ownEContent(entry) : null
  if (content) return { html: serializeChildren(content), from: 'e-content' }

  const articleBody = firstElement(root, (el) => attr(el, 'itemprop') === 'articleBody')
  if (articleBody) return { html: serializeChildren(articleBody), from: 'articleBody' }

  const articles = outermostArticles(root)
  if (articles.length === 1) {
    const article = articles[0]!
    article.childNodes = article.childNodes.filter(
      (child) => !isElement(child) || (child.tagName !== 'header' && child.tagName !== 'footer'),
    )
    return { html: serializeChildren(article), from: 'article' }
  }

  return { html: serializeChildren(root), from: 'fragment' }
}

function textOf(node: ChildNode): string {
  if (defaultTreeAdapter.isTextNode(node)) return node.value
  if (!isElement(node)) return ''
  return node.childNodes.map(textOf).join('')
}

/** Text as a reader compares it: whitespace collapsed, typographic quotes straightened. */
function comparableText(value: string): string {
  return value
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[ \t\n\r\f\u00a0]+/g, ' ')
    .trim()
}

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])

/**
 * The body to edit, or to assemble again with a new head (0174 §5, 0178).
 *
 * An h-entry's `e-content`, as stored. Anything else — html from before 0174, or a
 * source's own page — is taken whole, less a leading heading that repeats the title and a
 * leading paragraph that repeats the summary, exactly. The archive's `<header>` carries
 * those now, so they move rather than go. Nothing else at the top is touched, and a later
 * repeat stays (0093 rule 1).
 */
export function archiveBody(markup: string, head: Pick<ArchiveHead, 'title' | 'summary'>): string {
  const extracted = extractBody(markup)
  if (extracted.from === 'e-content') return extracted.html

  const fragment = parseInDiv(normalizeFragment(markup))
  const title = comparableText(head.title ?? '')
  const summary = comparableText(head.summary ?? '')
  let movedTitle = false
  let movedSummary = false
  while (fragment.childNodes.length) {
    const first = fragment.childNodes[0]!
    if (defaultTreeAdapter.isTextNode(first) && !comparableText(first.value)) {
      fragment.childNodes.shift()
      continue
    }
    if (!isElement(first)) break
    const text = comparableText(textOf(first))
    if (!movedTitle && title && HEADINGS.has(first.tagName) && text === title) {
      movedTitle = true
    } else if (!movedSummary && summary && first.tagName === 'p' && text === summary) {
      movedSummary = true
    } else {
      break
    }
    fragment.childNodes.shift()
  }
  return serializeChildren(fragment)
}

/**
 * The feature block's `src` in an h-entry archive's own head (0292): the `u-featured` image
 * outside `e-content` and outside any nested microformat. Undefined when there is none.
 */
export function archiveFeatureSrc(markup: string): string | undefined {
  const root = parseArchive(asciiTrim(markup))
  const entry = firstElement(root, (el) => hasClass(el, 'h-entry'))
  if (!entry) return undefined
  const find = (node: Element): Element | null => {
    for (const child of elementChildren(node)) {
      if (hasClass(child, 'e-content') || isMicroformatRoot(child)) continue
      if (hasClass(child, 'u-featured')) return child
      const found = find(child)
      if (found) return found
    }
    return null
  }
  const featured = find(entry)
  const src = featured ? attr(featured, 'src')?.trim() : undefined
  return src || undefined
}
