import { Readability, }               from '@mozilla/readability'
import { flattenReadabilityContent, } from '~/helpers/readability'
import { extractPageMetadata, type PageMetadata, } from '~/helpers/extractPageMetadata'

export type ProcessedHtmlResult = {
  processedHtml: string
  metadata: PageMetadata
}

export const getProcessedHtml = (
  rawHtml: string,
  url: string,
): ProcessedHtmlResult | null => {
  const parser = new DOMParser()
  const importDocument = parser.parseFromString(rawHtml, 'text/html',)

  // Extract metadata before Readability mutates the DOM
  const metadata = extractPageMetadata(importDocument, url,)

  importDocument.querySelectorAll('aside',).forEach(( aside, ) => {
    const blockquote = importDocument.createElement('blockquote',)
    blockquote.append(...aside.childNodes,)
    aside.replaceWith(blockquote,)
  },)
  const article = new Readability(importDocument, {
    debug           : false,
    nbTopCandidates : 10,
  },).parse()

  if ( !article || !article.content ) {
    return null
  }

  // Merge Readability fallbacks when meta/JSON-LD values are empty
  if ( !metadata.title && article.title ) {
    metadata.title = article.title.trim()
  }
  if ( !metadata.summary && article.excerpt ) {
    metadata.summary = article.excerpt.trim()
  }

  const processedHtml = flattenReadabilityContent(article.content).trim()

  return { processedHtml, metadata, }
}
