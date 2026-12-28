import { portfolioName, mediaUrl, postFeatureUrl, publicationCoverUrl } from '@permapress/imprint'
import {
  identityBio,
  identityName,
  postSummary,
  postTitle,
  publicationName,
  stringField,
} from '@permapress/imprint'
import type { SeedRecord } from './query'
import { shareImagePath, type ShareImageKind } from './og/path'

/** The host's default card (`apps/reader/scripts/generate-og.mjs` writes it): every layout that falls back to it reads this. */
export const HOST_CARD = {
  image: '/og.png',
  imageAlt: 'PermaPress — An escape hatch for walled gardens',
  imageWidth: 2400,
  imageHeight: 1260,
  imageType: 'image/png',
} as const

const SEED_UID = /^0x[0-9a-f]{64}$/i

/**
 * The page's own seed uid for `<meta name="permapress:seed-uid">`: a Re-publish link-back check
 * reads it to tell which identity or publication a link names. Null unless 0x and 64 hex digits.
 */
export function seedUidMeta(uid: string): string | null {
  return SEED_UID.test(uid) ? uid.toLowerCase() : null
}

export type SocialMeta = {
  title: string
  description: string
  /** Absolute https, or site-root path for the host default card. */
  image: string
  imageAlt: string
  ogType: 'article' | 'profile' | 'website'
  twitterCard: 'summary_large_image' | 'summary'
  /** Set for the host default card and the share cards (0206), where size/type are known. */
  imageWidth?: number
  imageHeight?: number
  imageType?: string
}

type ImagePick = {
  url: string
  kind: 'wide' | 'mark'
}

function hostCard(partial: {
  title: string
  description: string
  ogType: SocialMeta['ogType']
  imageAlt?: string
}): SocialMeta {
  return {
    ...HOST_CARD,
    title: partial.title,
    description: partial.description,
    imageAlt: partial.imageAlt ?? HOST_CARD.imageAlt,
    ogType: partial.ogType,
    twitterCard: 'summary_large_image',
  }
}

function withImage(
  partial: {
    title: string
    description: string
    ogType: SocialMeta['ogType']
    imageAlt: string
  },
  pick: ImagePick | null,
): SocialMeta {
  if (!pick) {
    return hostCard({
      title: partial.title,
      description: partial.description,
      ogType: partial.ogType,
      imageAlt: HOST_CARD.imageAlt,
    })
  }
  return {
    title: partial.title,
    description: partial.description,
    image: pick.url,
    imageAlt: partial.imageAlt,
    ogType: partial.ogType,
    twitterCard: pick.kind === 'wide' ? 'summary_large_image' : 'summary',
  }
}

function postImage(post: SeedRecord, publication: SeedRecord | null): ImagePick | null {
  const feature = postFeatureUrl(post.data)
  if (feature) return { url: feature, kind: 'wide' }
  if (publication) {
    const cover = publicationCoverUrl(publication.data)
    if (cover) return { url: cover, kind: 'wide' }
    const logo = mediaUrl(publication.data.logo)
    if (logo) return { url: logo, kind: 'mark' }
  }
  return null
}

/** The head's share card, rendered by the site on request (0206). */
function shareCard(
  partial: { title: string; description: string; ogType: SocialMeta['ogType']; imageAlt: string },
  kind: ShareImageKind,
  seed: SeedRecord,
): SocialMeta {
  return {
    ...partial,
    image: shareImagePath(kind, seed),
    twitterCard: 'summary_large_image',
    imageWidth: 1200,
    imageHeight: 630,
    imageType: 'image/png',
  }
}

/** Social head fields for a public post page. */
export function socialMetaForPost(
  post: SeedRecord,
  publication: SeedRecord | null,
): SocialMeta {
  const titleText = postTitle(post.data)
  const pubName = publication ? publicationName(publication.data) : ''
  const title = pubName ? `${titleText} · ${pubName}` : `${titleText} · PermaPress`
  const description = postSummary(post.data) || titleText
  return withImage(
    {
      title,
      description,
      ogType: 'article',
      imageAlt: titleText,
    },
    postImage(post, publication),
  )
}

/** Social head fields for a public publication index. */
export function socialMetaForPublication(publication: SeedRecord): SocialMeta {
  const name = publicationName(publication.data)
  const description =
    stringField(publication.data, 'description') || `Publication ${name}`
  return shareCard(
    {
      title: `${name} · PermaPress`,
      description,
      ogType: 'website',
      imageAlt: name,
    },
    'publications',
    publication,
  )
}

/** Social head fields for a public portfolio page (0307). */
export function socialMetaForPortfolio(portfolio: SeedRecord): SocialMeta {
  const name = portfolioName(portfolio.data)
  const description = stringField(portfolio.data, 'description') || name
  return shareCard(
    {
      title: `${name} · PermaPress`,
      description,
      ogType: 'website',
      imageAlt: name,
    },
    'portfolios',
    portfolio,
  )
}

/** Social head fields for a public identity page. */
export function socialMetaForIdentity(identity: SeedRecord, keptBy?: SeedRecord | null): SocialMeta {
  const name = identityName(identity.data)
  const description = keptBy
    ? `Kept by ${publicationName(keptBy.data)}, not claimed yet.`
    : identityBio(identity.data) || `Identity ${name}`
  return shareCard(
    {
      title: `${name} · PermaPress`,
      description,
      ogType: 'profile',
      imageAlt: name,
    },
    'identities',
    identity,
  )
}
