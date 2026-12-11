/**
 * The one allowlist for post body HTML, shared by the server sanitizer (sanitize-html)
 * and the browser sanitizer (DOMPurify on the real window). Anything not listed is dropped.
 * See docs/imprint/decisions/0175-render-sanitizes-last-against-one-allowlist.md.
 *
 * `class` stays: the archive document relies on `h-entry` / `e-content` surviving (0174).
 * No `style`, no `on*`, no forms, no embeds, no SVG/MathML. `id` is kept for footnotes but
 * namespaced (see `ID_PREFIX`) so post markup cannot clobber page globals.
 */
export const ALLOWED_TAGS = [
  // sectioning
  'article', 'section', 'nav', 'aside', 'header', 'footer', 'main', 'address', 'hgroup',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  // grouping
  'p', 'hr', 'pre', 'blockquote', 'ol', 'ul', 'li', 'dl', 'dt', 'dd',
  'figure', 'figcaption', 'div', 'details', 'summary',
  // text-level
  'a', 'em', 'strong', 'small', 's', 'cite', 'q', 'dfn', 'abbr', 'data', 'time', 'code', 'var',
  'samp', 'kbd', 'sub', 'sup', 'i', 'b', 'u', 'mark', 'bdi', 'bdo', 'span', 'br', 'wbr',
  'ins', 'del',
  // embedded
  'picture', 'source', 'img',
  // tables
  'table', 'caption', 'colgroup', 'col', 'tbody', 'thead', 'tfoot', 'tr', 'td', 'th',
] as const

export const ALLOWED_ATTR = [
  'id', 'class', 'itemprop', 'itemscope', 'itemtype', 'datetime', 'value', 'title', 'lang', 'dir',
  'href', 'rel', 'src', 'srcset', 'sizes', 'media', 'type', 'alt', 'width', 'height', 'loading',
  'cite', 'colspan', 'rowspan', 'scope', 'headers', 'start', 'reversed', 'open',
] as const

/** URL schemes allowed in href / src / srcset / cite. Relative URLs are always allowed. */
export const ALLOWED_SCHEMES = ['http', 'https', 'mailto', 'tel'] as const

/** `data:` is allowed on `img` only (inline images in imported posts); never on `a`. */
export const DATA_URI_TAGS = ['img'] as const

/** Elements whose contents are dropped along with the element, not unwrapped to text. */
export const DROP_WITH_CONTENT = [
  'script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'textarea', 'option',
  'select', 'svg', 'math', 'title', 'head',
] as const

/** Every `id` gets this prefix, and same-page `href="#x"` is rewritten to match. */
export const ID_PREFIX = 'user-content-'

export function prefixId(id: string): string {
  return id.startsWith(ID_PREFIX) ? id : `${ID_PREFIX}${id}`
}

export function prefixFragmentHref(href: string): string {
  if (!href.startsWith('#') || href.length === 1) return href
  return `#${prefixId(href.slice(1))}`
}
