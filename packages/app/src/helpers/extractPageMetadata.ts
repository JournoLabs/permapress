export type PageMetadata = {
  title?: string
  summary?: string
  featuredImageUrl?: string
}

const trim = (s: string | null | undefined): string | undefined =>
  s?.trim() || undefined

const getMetaContent = (
  doc: Document,
  property: string,
  useName = false,
): string | undefined => {
  const attr = useName ? 'name' : 'property'
  const el = doc.querySelector(`meta[${attr}="${property}"]`)
  return trim(el?.getAttribute('content') ?? undefined)
}

const resolveUrl = (url: string, baseUrl: string): string => {
  try {
    return new URL(url, baseUrl).href
  } catch {
    return url
  }
}

const extractJsonLdArticle = (doc: Document): Record<string, unknown> | null => {
  const scripts = doc.querySelectorAll('script[type="application/ld+json"]')
  for (const script of scripts) {
    try {
      const data = JSON.parse(script.textContent ?? '') as Record<string, unknown>
      if (data['@type'] === 'Article') {
        return data
      }
      const graph = data['@graph'] as Record<string, unknown>[] | undefined
      if (Array.isArray(graph)) {
        const article = graph.find((g) => g['@type'] === 'Article')
        if (article) return article
      }
    } catch {
      // skip invalid JSON
    }
  }
  return null
}

export const extractPageMetadata = (
  doc: Document,
  baseUrl: string,
): PageMetadata => {
  const result: PageMetadata = {}

  // Title: og:title → twitter:title → JSON-LD headline → <title>
  result.title =
    trim(getMetaContent(doc, 'og:title')) ??
    trim(getMetaContent(doc, 'twitter:title', true)) ??
    (() => {
      const article = extractJsonLdArticle(doc)
      const headline = article?.headline
      return typeof headline === 'string' ? trim(headline) : undefined
    })() ??
    trim(doc.querySelector('title')?.textContent ?? undefined)

  // Summary: og:description → twitter:description → meta description → JSON-LD
  result.summary =
    trim(getMetaContent(doc, 'og:description')) ??
    trim(getMetaContent(doc, 'twitter:description', true)) ??
    trim(getMetaContent(doc, 'description', true)) ??
    (() => {
      const article = extractJsonLdArticle(doc)
      const desc = article?.description
      return typeof desc === 'string' ? trim(desc) : undefined
    })()

  // Image: og:image → twitter:image → JSON-LD image.url
  const ogImageWidth = parseInt(
    getMetaContent(doc, 'og:image:width') ?? '',
    10,
  )
  const ogImage = getMetaContent(doc, 'og:image')
  const twitterImage = getMetaContent(doc, 'twitter:image', true)

  let imageUrl: string | undefined
  if (ogImage && (isNaN(ogImageWidth) || ogImageWidth >= 200)) {
    imageUrl = ogImage
  } else if (twitterImage) {
    imageUrl = twitterImage
  } else {
    const article = extractJsonLdArticle(doc)
    const image = article?.image as { url?: string } | string | undefined
    if (image && typeof image === 'object' && typeof image.url === 'string') {
      imageUrl = image.url
    } else if (typeof image === 'string') {
      imageUrl = image
    }
  }

  if (imageUrl) {
    result.featuredImageUrl = resolveUrl(imageUrl, baseUrl)
  }

  return result
}
