import { useEffect, useMemo, type FC } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SeedImage, useItemProperty } from '@seedprotocol/react'
import { Item, getCorrectId, type IItemProperty } from '@seedprotocol/sdk'
import { normalizeRelationPropertyValue } from '@seedprotocol/arweave'
import { HostFooter, HostMasthead, Masthead, PostArticle, type PostAuthorSeed } from '@permapress/reader-ui'
import { UNNAMED, identityName, postArticleFields, publicationName, seedAccent } from '@permapress/imprint'
import { Mark } from '~/components/imprint'
import { useHeadSpecimen } from '~/components/Manage/ManageHead'
import SeedImageOrMark from '~/components/Page/SeedImageOrMark'
import { useSetPreviewStatus } from '~/components/Preview/PreviewGuest'
import { isFilePropertyValueResolved } from '~/helpers/filePropertyValue'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'
import { hostClaimers } from '~/helpers/hostListings'
import { relationIds } from '~/helpers/relationIds'

/**
 * The public post page, typeset from what the editor and Details hold now (0179): the head from
 * the Post's fields, the home title's masthead, the feature from the image property, and the body.
 * It is `apps/reader`'s page from the same `@permapress/reader-ui` components, with no record panel.
 */

type Ids = { seedLocalId?: string; seedUid?: string }

function stringValue(property: { value?: unknown } | undefined): string {
  return typeof property?.value === 'string' ? property.value : ''
}

function hasImage(property: IItemProperty<any> | undefined): property is IItemProperty<any> {
  return typeof property?.value === 'string' && property.value !== ''
}

/**
 * Each author Identity as the byline reads it, in the Post's order, with its local portrait. A
 * claimed stand-in is its claimer, as the host prints it (0348).
 */
function usePreviewAuthors(authors: unknown) {
  const ids = relationIds(authors)
  return useQuery({
    queryKey: ['post-preview', 'authors', ids],
    queryFn: async (): Promise<PostAuthorSeed[]> => {
      const seeds: PostAuthorSeed[] = []
      const keptUids: string[] = []
      for (const id of ids) {
        const { localId, uid } = getCorrectId(id)
        const identity = (await Item.find({ modelName: 'Identity', seedLocalId: localId, seedUid: uid })) as
          | { seedUid?: string; seedLocalId?: string; displayName?: unknown; accent?: unknown; keptFor?: unknown; allProperties?: Record<string, IItemProperty<any>> }
          | null
          | undefined
        if (!identity) continue
        if (identity.keptFor && identity.seedUid) keptUids.push(identity.seedUid)
        const avatar = identity.allProperties?.avatarImage
        const seed = {
          seedUid: identity.seedUid || identity.seedLocalId || id,
          data: {
            displayName: typeof identity.displayName === 'string' ? identity.displayName : '',
            accent: typeof identity.accent === 'string' ? identity.accent : '',
          },
        }
        seeds.push({
          ...seed,
          // The byline's slot is 32px, and draws this mark itself when there is no portrait.
          avatar: hasImage(avatar) ? (
            <SeedImageOrMark
              property={avatar}
              mark={
                <Mark kind="identity" name={identityName(seed.data)} accent={seedAccent('identity', seed)} size={32} />
              }
            />
          ) : undefined,
        })
      }
      const claimers = await hostClaimers(keptUids)
      const named = new Map<string, PostAuthorSeed>()
      for (const seed of seeds) {
        const claimer = claimers.get(seed.seedUid.toLowerCase())
        // One of the author's own identities keeps its local portrait.
        const today = claimer ? (seeds.find((s) => s.seedUid.toLowerCase() === claimer.seedUid.toLowerCase()) ?? claimer) : seed
        if (!named.has(today.seedUid.toLowerCase())) named.set(today.seedUid.toLowerCase(), today)
      }
      return [...named.values()]
    },
  })
}

/** The home title's masthead, as its manage head draws it (0214); the host's without one (0135). */
const PreviewMasthead: FC<{ publication: Ids }> = ({ publication }) => {
  const head = useHeadSpecimen('Publication', publication)
  return (
    <Masthead
      variant="publication"
      publicationName={publicationName(head.seed.data)}
      publicationAccent={seedAccent('publication', head.seed)}
      publicationHref="#"
      publicationLogo={head.mark}
    />
  )
}

const PostPreviewPage: FC<Ids> = ({ seedLocalId, seedUid }) => {
  const ids = { seedLocalId, seedUid }
  const { property: title } = useItemProperty({ propertyName: 'title', ...ids })
  const { property: summary } = useItemProperty({ propertyName: 'summary', ...ids })
  const { property: html } = useItemProperty({ propertyName: 'html', ...ids })
  const { property: feature } = useItemProperty({ propertyName: 'featureImage', ...ids })
  const { property: authorsProperty } = useItemProperty({ propertyName: 'authors', ...ids })
  const { property: publicationProperty } = useItemProperty({ propertyName: 'publication', ...ids })

  const authors = usePreviewAuthors(authorsProperty?.value)

  // An html still held as a storage id is not the document yet; say so rather than print it.
  const htmlValue = stringValue(html)
  const htmlReady = isFilePropertyValueResolved('html', htmlValue)
  const setStatus = useSetPreviewStatus()
  const status = htmlValue && !htmlReady ? 'Loading the body…' : null
  useEffect(() => {
    setStatus(status)
    return () => setStatus(null)
  }, [status, setStatus])

  const drawsFeature = hasImage(feature)
  const fields = useMemo(
    () =>
      postArticleFields(
        {
          data: {
            title: stringValue(title) || UNNAMED.Post,
            summary: stringValue(summary),
            html: htmlReady ? htmlValue : '',
          },
          timeCreated: 0,
        },
        { drawsFeature },
      ),
    [title?.value, summary?.value, htmlValue, htmlReady, drawsFeature],
  )

  // The relation may hold the title's uid or, before it was published, its local id.
  const publicationRef = normalizeRelationPropertyValue(publicationProperty?.value) ?? null
  const publication = publicationRef
    ? isValidEasAttestationUid(publicationRef)
      ? { seedUid: publicationRef }
      : { seedLocalId: publicationRef }
    : null

  return (
    <>
      {publication ? <PreviewMasthead publication={publication} /> : <HostMasthead />}
      <PostArticle
        {...fields}
        authors={authors.data ?? []}
        specimen
        featureMedia={drawsFeature ? <SeedImage imageProperty={feature} alt="" /> : undefined}
      />
      <HostFooter />
    </>
  )
}

export default PostPreviewPage
