import { useCallback, useEffect, useMemo, useState, type FC } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SeedImage, SeedMediaAudio, useItemProperty } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import {
  IdentityPage,
  PortfolioPage,
  PublicationPage,
  type IdentityPageCard,
  type PortfolioCardClip,
  type PortfolioPageSection,
  type PublicationPageCard,
} from '@permapress/reader-ui'
import {
  homePublication,
  orderPortfolioClips,
  portfolioKind,
  postPath,
  publicationsFromPosts,
  type ListedSeed,
  type SeedRef,
} from '@permapress/imprint'
import { useHeadSpecimen } from '~/components/Manage/ManageHead'
import { useSetPreviewStatus } from '~/components/Preview/PreviewGuest'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'
import { hostGetSeed, hostListings } from '~/helpers/hostListings'
import { useFeaturedClips, usePortfolioSections, useSectionClips, useSectionFields } from '~/hooks/usePortfolio'
import { useClipFields } from '~/components/Portfolio/PortfolioClipRow'
import { portfolioClipFromFields } from '~/helpers/portfolioWork'
import type { ManageModel } from '~/hooks/useManageLivePage'

/**
 * The host's index pages, typeset from what the form holds now (0188). The pages are the ones
 * `apps/reader` serves (`@permapress/reader-ui`), and the posts under the head are the ones it lists,
 * read the same way (0189). Only the head is the author's unpublished words.
 */

type Ids = { seedLocalId?: string; seedUid?: string }

/** Lists are pulled at most every 30 seconds, as the app's own lists are (0164). */
const STALE_MS = 30_000

/** Says on the guest's bar what the page is still waiting for, or that it could not get it. */
function useArchiveStatus(query: { isPending: boolean; isError: boolean }, enabled: boolean) {
  const setStatus = useSetPreviewStatus()
  const message = !enabled
    ? null
    : query.isError
      ? 'Posts could not be loaded from the network'
      : query.isPending
        ? 'Loading posts…'
        : null
  useEffect(() => {
    setStatus(message)
    return () => setStatus(null)
  }, [message, setStatus])
}

type PageProps = Ids & { address?: string }

export const PublicationPreviewPage: FC<PageProps> = ({ seedLocalId, seedUid, address }) => {
  const ids = { seedLocalId, seedUid }
  // The head as manage draws it (0214), so Preview and the head never disagree.
  const head = useHeadSpecimen('Publication', ids)
  const { property: admins } = useItemProperty({ propertyName: 'admins', ...ids })
  const { property: staff } = useItemProperty({ propertyName: 'staff', ...ids })

  const publication: SeedRef = head.seed
  // A draft title has no uid, so nothing can be in it yet (0132).
  const live = isValidEasAttestationUid(seedUid)
  // The roster in the form now: an agreed name prints at this Publish (0133).
  const roster = { admins: admins?.value ?? null, staff: staff?.value ?? null }

  const archive = useQuery({
    queryKey: ['host-preview', 'publication', seedUid, roster],
    enabled: live,
    staleTime: STALE_MS,
    queryFn: async () => {
      // Membership needs the attester of the title's record (0132), which only the network has.
      const head = await hostGetSeed(seedUid!)
      const posts = await hostListings.postsForPublication({
        seedUid: seedUid!,
        attester: head?.attester,
        data: {},
      })
      const { people } = await hostListings.publicationPeople({ data: roster }, posts)
      return { posts, people }
    },
  })
  useArchiveStatus(archive, live)

  const cards: PublicationPageCard[] | null = !live
    ? []
    : (archive.data?.posts.map((post) => ({ post, href: postPath(post, publication) })) ?? null)

  return (
    <PublicationPage
      publication={publication}
      address={address}
      people={archive.data?.people}
      cards={cards}
      specimen
      cover={head.cover}
      mark={head.mark}
    />
  )
}

export const IdentityPreviewPage: FC<PageProps> = ({ seedLocalId, seedUid }) => {
  const ids = { seedLocalId, seedUid }
  const head = useHeadSpecimen('Identity', ids)

  const live = isValidEasAttestationUid(seedUid)
  const archive = useQuery({
    queryKey: ['host-preview', 'identity', seedUid],
    enabled: live,
    staleTime: STALE_MS,
    queryFn: async () => {
      const [{ posts }, pubs] = await Promise.all([
        hostListings.postsForIdentity(seedUid!),
        hostListings.publicationsByUid(),
      ])
      const cards: IdentityPageCard[] = posts.map((post) => {
        const publication = homePublication(post, pubs)
        return { post, publication, href: postPath(post, publication) }
      })
      return { cards, titles: publicationsFromPosts<ListedSeed>(posts, pubs) }
    },
  })
  useArchiveStatus(archive, live)

  return (
    <IdentityPage
      identity={head.seed}
      publications={archive.data?.titles}
      cards={!live ? [] : (archive.data?.cards ?? null)}
      specimen
      cover={head.cover}
      avatar={head.mark}
    />
  )
}

/* ------------------------------------------------------------------ portfolio */

type ItemRef = Pick<IItem<any>, 'seedLocalId' | 'seedUid'>

function itemKey(item: ItemRef): string {
  return item.seedLocalId || item.seedUid || ''
}

/** Values reported up by the readers below, keyed by item. A reader that unmounts takes its entry. */
function useReports<T>() {
  const [map, setMap] = useState<Record<string, T>>({})
  const report = useCallback(
    (key: string, value: T | null) =>
      setMap((prev) => {
        if (value == null) {
          if (!(key in prev)) return prev
          const next = { ...prev }
          delete next[key]
          return next
        }
        return prev[key] === value ? prev : { ...prev, [key]: value }
      }),
    [],
  )
  return [map, report] as const
}

function useReport<T>(key: string, value: T, report: (key: string, value: T | null) => void) {
  useEffect(() => report(key, value), [key, value, report])
  useEffect(() => () => report(key, null), [key, report])
}

/**
 * One clip's properties as the card takes them (0198). Images and files are local until Publish,
 * so the slot is `SeedImage` and an episode plays through `SeedMediaAudio` on the file we hold.
 */
const ClipReader: FC<{ clip: ItemRef; report: (key: string, value: PortfolioCardClip | null) => void }> = ({
  clip,
  report,
}) => {
  const {
    url,
    title,
    kind: kindValue,
    outlet,
    role,
    note,
    datePublished,
    copy,
    savedAt,
    duration,
    width,
    height,
    pages,
    pinned,
    imageProperty,
    fileProperty,
    hasImage,
    hasFile,
  } = useClipFields(clip)
  // A File's `value` is a `blob:` URL in SDK 0.7.5 (its contents in 0.7.4, which can't be played).
  const fileUrl = typeof fileProperty?.value === 'string' && fileProperty.value.startsWith('blob:') ? fileProperty.value : null
  const kind = portfolioKind(kindValue || 'page')
  const key = itemKey(clip)
  // A PermaPress post: the pinned version's words as this device holds them, as the site reads
  // them as of the clip's attestation (0205, 0211). Preview's links are inert, so the address is the post's own.
  const post = useMemo(
    () =>
      kind === 'post' && pinned.seedUid && pinned.words
        ? {
            title: pinned.words.title,
            summary: pinned.words.summary,
            href: postPath({ seedUid: pinned.seedUid, data: { slug: pinned.words.slug, title: pinned.words.title } }),
          }
        : null,
    [kind, pinned.seedUid, pinned.words],
  )

  const value = useMemo<PortfolioCardClip>(
    () => ({
      ...portfolioClipFromFields(
        key,
        { kind, url, title, outlet, role, note, datePublished, copy, savedAt, duration, width, height, pages, hasFile, hasImage },
        post,
      ),
      media: hasImage ? <SeedImage imageProperty={imageProperty} alt="" /> : undefined,
      player:
        kind === 'audio' && fileUrl ? (
          <SeedMediaAudio value={fileUrl} preload="none" className="h-9 w-full max-w-[360px]" />
        ) : undefined,
    }),
    [key, kind, url, title, outlet, role, note, datePublished, hasFile, hasImage, savedAt, copy, duration, width, height, pages, post, imageProperty, fileUrl],
  )
  useReport(key, value, report)
  return null
}

type SectionReport = { section: Omit<PortfolioPageSection, 'clips'>; clips: ItemRef[] }

/** One section's name, view, order and clips, in the section's list order. */
const SectionReader: FC<{ section: ItemRef; report: (key: string, value: SectionReport | null) => void }> = ({
  section,
  report,
}) => {
  const { name, view, order } = useSectionFields(section)
  const { clips } = useSectionClips(section)
  const key = itemKey(section)
  const value = useMemo<SectionReport>(
    () => ({
      section: { id: key, name, view, order },
      clips,
    }),
    [key, name, view, order, clips],
  )
  useReport(key, value, report)
  return null
}

/**
 * The portfolio's public page, typeset from the sections and clips on this device (0188, 0200).
 * Drafts sit on top in manage (0197); here clips take the place they will have once published.
 */
export const PortfolioPreviewPage: FC<PageProps> = ({ seedLocalId, seedUid }) => {
  const ids = { seedLocalId, seedUid }
  const head = useHeadSpecimen('Portfolio', ids)
  const portfolioRef = useMemo(() => ({ seedLocalId, seedUid }), [seedLocalId, seedUid])
  const { sections: sectionItems } = usePortfolioSections(portfolioRef)
  const { clips: featuredItems } = useFeaturedClips(portfolioRef)
  const [sectionReports, reportSection] = useReports<SectionReport>()
  const [clipReports, reportClip] = useReports<PortfolioCardClip>()

  const clipItems = useMemo(() => {
    const seen = new Map<string, ItemRef>()
    for (const item of [...Object.values(sectionReports).flatMap((r) => r.clips), ...featuredItems]) {
      const key = itemKey(item)
      if (key && !seen.has(key)) seen.set(key, item)
    }
    return [...seen.entries()]
  }, [sectionReports, featuredItems])

  const pick = (items: ItemRef[]) =>
    items.map((item) => clipReports[itemKey(item)]).filter((c): c is PortfolioCardClip => !!c)
  // Null until every section has reported, so the page never says it is empty while reading.
  const ready = sectionItems.every((s) => sectionReports[itemKey(s)])
  const sections: PortfolioPageSection[] | null = ready
    ? sectionItems.map((item) => {
        const { section, clips } = sectionReports[itemKey(item)]!
        return { ...section, clips: orderPortfolioClips(pick(clips), section.order) }
      })
    : null

  return (
    <>
      {sectionItems.map((section) => (
        <SectionReader key={itemKey(section)} section={section} report={reportSection} />
      ))}
      {clipItems.map(([key, clip]) => (
        <ClipReader key={key} clip={clip} report={reportClip} />
      ))}
      <PortfolioPage
        portfolio={head.seed}
        featured={pick(featuredItems).slice(0, 3)}
        sections={sections}
        specimen
        cover={head.cover}
        mark={head.mark}
      />
    </>
  )
}

export const PREVIEW_PAGE: Record<ManageModel, FC<PageProps>> = {
  Publication: PublicationPreviewPage,
  Portfolio: PortfolioPreviewPage,
  Identity: IdentityPreviewPage,
}
