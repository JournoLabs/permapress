import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { readingTimeLabel, sanitizeHtml } from '@permapress/imprint'
import { fileAddress } from '~/helpers/arweaveRows'
import { resolveBylineNames } from '~/helpers/feedMapDeriveAssemble'
import type { SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import { publisherImageUrls, stringProp } from '~/helpers/feedMapSources'
import { identityForRef, type OwnedIdentity } from '~/hooks/useOwnedIdentityRows'

/** The bag names identities by ref. Any the page can't name leaves the name the item prints. */
function bylineNames(
  authors: unknown,
  identities: OwnedIdentity[],
  mappings: FieldMapping[],
  sources: SourceNode[],
): string[] {
  const refs = Array.isArray(authors) ? authors.filter((ref): ref is string => typeof ref === 'string') : []
  const names = refs.flatMap((ref) => identityForRef(identities, ref)?.name ?? [])
  return refs.length > 0 && names.length === refs.length ? names : resolveBylineNames(mappings, sources)
}

/** The post a tested item would publish as, from the server's bag. */
export function testedPreview({
  bag,
  sources,
  mappings,
  identities,
}: {
  bag: Record<string, unknown>
  sources: SourceNode[]
  mappings: FieldMapping[]
  identities: OwnedIdentity[]
}): SamplePreviewModel {
  const html = stringProp(bag, 'html')
  const title = stringProp(bag, 'title')
  const summary = stringProp(bag, 'summary')
  return {
    storedHtml: sanitizeHtml(html),
    sampleUrl: stringProp(bag, 'importUrl'),
    imagesAtPublisher: publisherImageUrls(html).length > 0,
    read: readingTimeLabel(html || summary || title),
    bag,
    post: {
      title,
      summary,
      feature: fileAddress(bag.featureImage),
      byline: bylineNames(bag.authors, identities, mappings, sources),
    },
  }
}
