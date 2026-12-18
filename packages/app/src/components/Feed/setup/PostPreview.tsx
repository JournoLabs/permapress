import { useMemo, type FC } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Masthead, PostArticle, type PostAuthorSeed } from '@permapress/reader-ui'
import { UNNAMED, mediaUrl, postArticleFields, publicationPath, type SeedRef } from '@permapress/imprint'
import { InfoPopover } from '~/components/imprint'
import type { SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import { publicHostOrigin } from '~/helpers/publicHost'

/** Said in the body's place when nothing fills it; the public page's own line is for readers. */
const EMPTY_BODY =
  '<p style="color: var(--ink-3)">Nothing fills the body yet. In <b>Shape the post</b>, choose a source for html.</p>'

type PublicationBit = { name?: string; slug?: string; seedUid?: string; logo?: unknown }

type Props = {
  /** The map applied to one feed item (composeSamplePreview); null before a feed loads. */
  model: SamplePreviewModel | null
  itemTitle: string
  itemIndex: number
  itemCount: number
  onPrev?: () => void
  onNext?: () => void
  busy?: boolean
  publicationName: string
  publicationAccent?: string
  publication?: PublicationBit | null
}

/** The board the post sits on: `--rule` lines over `--wash` (0298). */
const BOARD = {
  backgroundColor: 'var(--wash)',
  backgroundImage:
    'linear-gradient(var(--rule) 1px, transparent 1px), linear-gradient(90deg, var(--rule) 1px, transparent 1px)',
  backgroundSize: '24px 24px',
}

/**
 * Setup's right panel (0298): the post the current map makes from one feed item, typeset as the
 * sample guest sets it, and said not to be published. It follows the map as it changes.
 */
const PostPreview: FC<Props> = ({
  model,
  itemTitle,
  itemIndex,
  itemCount,
  onPrev,
  onNext,
  busy,
  publicationName,
  publicationAccent,
  publication,
}) => {
  const seed = publication?.seedUid
    ? ({ seedUid: publication.seedUid, data: { name: publication.name, slug: publication.slug } } satisfies SeedRef)
    : null
  const pubHref = seed && publicHostOrigin ? `${publicHostOrigin}${publicationPath(seed)}` : undefined
  // The public page's fields (postArticleFields): the head from the mapped title, summary and
  // feature, the body without its leading head. So the title shows whatever the html row does.
  const fields = useMemo(
    () =>
      model
        ? postArticleFields({
            data: {
              title: model.post?.title || UNNAMED.Post,
              summary: model.post?.summary ?? '',
              featureImage: model.post?.feature ?? '',
              html: model.storedHtml,
            },
            timeCreated: 0,
          })
        : null,
    [model],
  )
  const byline = useMemo<PostAuthorSeed[]>(
    () => (model?.post?.byline ?? []).map((name, i) => ({ seedUid: `byline-${i}-${name}`, data: { displayName: name } })),
    [model?.post?.byline],
  )
  const arrow =
    'inline-flex size-8 items-center justify-center rounded-full border border-line bg-paper text-ink hover:border-ink disabled:opacity-40'

  return (
    <section aria-label="The post" className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rule bg-wash px-6 pb-3 pt-5">
        <div className="flex basis-full items-center gap-1">
          <h2 className="text-[15px] font-bold tracking-tight text-ink">Preview</h2>
          <InfoPopover label="About the preview">
            <p>
              Use the arrows to check other items from the feed. Point at any part of the post to find the setting that
              fills it, and click to open that setting. Nothing here is published.
            </p>
          </InfoPopover>
        </div>
        {itemCount > 0 ? (
          <>
            <button type="button" className={arrow} aria-label="Previous item" disabled={busy || !onPrev} onClick={onPrev}>
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" className={arrow} aria-label="Next item" disabled={busy || !onNext} onClick={onNext}>
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <span className="min-w-0">
              <span className="block max-w-[22rem] truncate text-[13px] font-semibold text-ink">{itemTitle || UNNAMED.Post}</span>
              <span className="block text-[12px] text-ink-3">
                Item {itemIndex + 1} of {itemCount}
              </span>
            </span>
          </>
        ) : (
          <span className="text-[12px] text-ink-3">No item yet</span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-7 py-9" style={BOARD}>
        <div className="mx-auto max-w-[680px] overflow-hidden rounded-[14px] border border-rule bg-paper shadow-[0_1px_2px_rgba(15,20,25,0.05),0_16px_40px_-12px_rgba(15,20,25,0.16)]">
          {model ? (
            <>
              <div data-map-field="@publication">
                <Masthead
                  variant="publication"
                  publicationName={publicationName}
                  publicationAccent={publicationAccent}
                  publicationLogoUrl={mediaUrl(publication?.logo)}
                  publicationHref={pubHref}
                />
              </div>
              {fields ? (
                <PostArticle {...fields} body={fields.body || EMPTY_BODY} authors={byline} specimen fieldMarks />
              ) : null}
            </>
          ) : (
            <div className="px-8 py-16 text-center">
              <p className="text-[13.5px] text-ink-3">
                In <b className="text-ink">Feed</b>, paste your feed’s address to preview a post.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default PostPreview
