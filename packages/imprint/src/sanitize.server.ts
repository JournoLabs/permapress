import sanitize from 'sanitize-html'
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
 * Server sanitizer (SSR, Bun, Node). Resolved via `#sanitize` everywhere except browser builds,
 * which get `sanitize.browser.ts` (DOMPurify on the real window).
 *
 * Not DOMPurify here: it needs a DOM it supports. linkedom is not one — `isSupported` comes back
 * false and `sanitize()` returns its input unchanged. DOMPurify's README calls happy-dom unsafe,
 * and jsdom pulls undici, which @vercel/nft does not pack under Bun (post pages 404 on Vercel
 * Node). sanitize-html runs on htmlparser2 and needs no DOM.
 */
const OPTIONS: sanitize.IOptions = {
  allowedTags: [...ALLOWED_TAGS],
  allowedAttributes: { '*': [...ALLOWED_ATTR] },
  allowedSchemes: [...ALLOWED_SCHEMES],
  allowedSchemesByTag: Object.fromEntries(
    DATA_URI_TAGS.map((tag) => [tag, [...ALLOWED_SCHEMES, 'data']]),
  ),
  allowedSchemesAppliedToAttributes: ['href', 'src', 'cite', 'srcset'],
  allowProtocolRelative: true,
  disallowedTagsMode: 'discard',
  nonTextTags: [...DROP_WITH_CONTENT],
  transformTags: {
    '*': (tagName, attribs) => {
      if (attribs.id) attribs.id = prefixId(attribs.id)
      // Arweave links and media load through the host's media route when one is configured
      // (0239): Query moves them onto the site's first read gateway, which is ours.
      if (attribs.href) attribs.href = readerMediaSrc(prefixFragmentHref(attribs.href))
      if (attribs.src) attribs.src = readerMediaSrc(attribs.src)
      if (attribs.srcset) attribs.srcset = readerMediaSrcset(attribs.srcset)
      return { tagName, attribs }
    },
  },
}

export function sanitizeHtml(html: string): string {
  if (!html) return ''
  return sanitize(html, OPTIONS)
}
