import { sanitizeHtml } from '#sanitize'
import { formatSealDate } from './format'
import { postFeatureUrl } from './media'
import { readingTimeLabel, wordCountLabel } from './readingTime'
import { postBodyHtml, postHtml, postPublishedTimeMs, postSummary, postTitle } from './seedData'
import { stripLeadingHead } from './stripLeadingHead'

type PostSeed = { data: Record<string, unknown>; timeCreated: number }

/**
 * The text a reader reads, found without parsing the archive: everything from its `e-content`
 * on, since the head, title block and byline come before it; tags are stripped when counting.
 * Parsing with `extractBody` instead took 4.3 s of an 18 s production render of /posts, most of it
 * walking images inlined as data URIs.
 */
function readingText(html: string): string {
  const start = html.search(/<[a-z][^>]*\bclass\s*=\s*["'][^"']*\be-content\b/i)
  return start >= 0 ? html.slice(start) : html.replace(/<head\b[\s\S]*?<\/head>/i, ' ')
}

/** The post's sealed word count (0243). Query returns a number as a decimal string. */
function sealedWordCount(data: Record<string, unknown>): number | null {
  const value = data.wordCount
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return null
  const words = Number(value)
  return Number.isSafeInteger(words) && words >= 0 ? words : null
}

/**
 * What a post's card and its page print around the body, read one way for both. `read` is null
 * unless the post sealed a word count: lists don't load bodies, so `html` may hold the body's
 * address and is never counted here (0243). Cheap enough to run per card, and twice: Astro's React
 * renderer calls a component once to detect it.
 */
export function postHeadFields(post: PostSeed) {
  const title = postTitle(post.data)
  const summary = postSummary(post.data)
  const words = sealedWordCount(post.data)
  const publishedMs = postPublishedTimeMs(post.data, post.timeCreated)
  return {
    title,
    summary,
    feature: postFeatureUrl(post.data),
    publishedMs,
    publishedDate: formatSealDate(publishedMs),
    read: words === null ? null : wordCountLabel(words),
  }
}

/**
 * A post page's `PostArticle` fields, authors aside: the body without its leading head (0093),
 * sanitized, and its reading time counted from that body, not the sealed count (0243).
 * `drawsFeature`: the caller draws a feature the record has no URL for yet (the app's Preview, 0179),
 * so a leading image is stripped as it will be once the feature is published.
 */
export function postArticleFields(post: PostSeed, { drawsFeature = false }: { drawsFeature?: boolean } = {}) {
  const { title, summary, feature, publishedDate } = postHeadFields(post)
  const html = postHtml(post.data)
  const read = readingTimeLabel((html && readingText(html)) || summary || title)
  const body = sanitizeHtml(
    // Sanitize last: stripLeadingHead re-serializes.
    stripLeadingHead(postBodyHtml(post.data), {
      title,
      summary: summary || undefined,
      featureImage: feature || (drawsFeature ? 'local' : undefined),
    }),
  )
  return { title, summary, feature, body, publishedDate, read }
}
