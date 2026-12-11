import createDOMPurify from 'dompurify'
import {
  ALLOWED_ATTR,
  ALLOWED_SCHEMES,
  ALLOWED_TAGS,
  DATA_URI_TAGS,
  DROP_WITH_CONTENT,
  prefixFragmentHref,
  prefixId,
} from './sanitizePolicy'
import { readerMediaSrc, readerMediaSrcset } from './media'

/**
 * Browser sanitizer: DOMPurify bound to the real window. Resolved via `#sanitize` under the
 * `browser` condition; SSR, Bun and Node get `sanitize.server.ts`. Same allowlist for both.
 */
const ALLOWED_URI_REGEXP = new RegExp(
  `^(?:(?:${ALLOWED_SCHEMES.join('|')}):|[^a-z]|[a-z+.\\-]+(?:[^a-z+.\\-:]|$))`,
  'i',
)

const URL_ATTRS = new Set(['href', 'src', 'cite', 'srcset'])
const DATA_URI_TAG_SET = new Set<string>(DATA_URI_TAGS)
// Browsers ignore leading control characters and spaces before a URL's scheme.
// eslint-disable-next-line no-control-regex
const isDataUrl = (value: string) => /^[\u0000- ]*data:/i.test(value)

// Own instance, so the id hook does not leak into other DOMPurify callers.
const DOMPurify = createDOMPurify(window)
// Rewrites before validation, as the server's transformTags does.
DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
  if (data.attrName === 'id') data.attrValue = prefixId(data.attrValue)
  else if (data.attrName === 'href') data.attrValue = readerMediaSrc(prefixFragmentHref(data.attrValue))
  else if (data.attrName === 'src') data.attrValue = readerMediaSrc(data.attrValue)
  else if (data.attrName === 'srcset') data.attrValue = readerMediaSrcset(data.attrValue)
  // DOMPurify has no option to narrow its own data: list (img, source, audio, video, image,
  // track), so drop data: URLs on every tag the policy doesn't list, as the server does.
  if (URL_ATTRS.has(data.attrName) && !DATA_URI_TAG_SET.has(node.nodeName.toLowerCase()) && isDataUrl(data.attrValue)) {
    data.keepAttr = false
  }
})

export function sanitizeHtml(html: string): string {
  if (!html) return ''
  if (!DOMPurify.isSupported) {
    throw new Error('sanitizeHtml: DOMPurify is not supported in this environment')
  }
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_TAGS],
    ALLOWED_ATTR: [...ALLOWED_ATTR],
    ALLOWED_URI_REGEXP,
    FORBID_CONTENTS: [...DROP_WITH_CONTENT],
    ALLOW_DATA_ATTR: false,
  })
}
