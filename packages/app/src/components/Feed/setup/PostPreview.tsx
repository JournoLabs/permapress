import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Masthead, PostArticle, type PostAuthorSeed } from '@permapress/reader-ui'
import { UNNAMED, mediaUrl, postArticleFields, publicationPath, type SeedRef } from '@permapress/imprint'
import { AnswerIcon } from '~/components/Feed/setup/AnswerIcon'
import { InfoPopover } from '~/components/imprint'
import type { SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import { escapeAttr } from '~/helpers/fieldSelector'
import { publicHostOrigin } from '~/helpers/publicHost'
import type { TestAnswerKind } from '~/helpers/testAnswer'
import { cn } from '~/lib/utils'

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
  /** What a test says of this item. A null `kind` has no answer: testing, waiting, not in the test. */
  answer?: { kind: TestAnswerKind | null; line: string } | null
  /** The post field behind the answer; its part is marked. */
  markedField?: string | null
  /** The item would be skipped, so there would be no such post. */
  dimmed?: boolean
  /** The item as the feed sends it. Null leaves out Feed item. */
  itemXml?: string | null
}

type View = 'post' | 'html' | 'item'

const CARD = 'mx-auto max-w-[680px] overflow-hidden rounded-[14px] border border-rule bg-paper'

/** The post's html or the feed's xml, as text. */
const Source: FC<{ caption: string; text: string }> = ({ caption, text }) => (
  <div className={cn(CARD, 'px-7 py-6')}>
    <p className="text-[12.5px] text-ink-3">{caption}</p>
    <pre className="mt-3 whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-ink [overflow-wrap:anywhere]">{text}</pre>
  </div>
)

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
  answer,
  markedField,
  dimmed,
  itemXml,
}) => {
  const [picked, setView] = useState<View>('post')
  const view: View = picked === 'item' && !itemXml ? 'post' : picked
  const board = useRef<HTMLDivElement>(null)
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
  // The post's markup is set as HTML, so its part is marked in the DOM, as SetupLayout marks hovers.
  useEffect(() => {
    const root = board.current
    if (!root) return
    for (const el of root.querySelectorAll('[data-flagged]')) el.removeAttribute('data-flagged')
    if (!markedField) return
    for (const el of root.querySelectorAll(`[data-map-field="${escapeAttr(markedField)}"]`)) el.setAttribute('data-flagged', '')
  }, [markedField, fields, byline, view])
  const views: { id: View; label: string }[] = [
    { id: 'post', label: 'Post' },
    { id: 'html', label: 'HTML' },
    ...(itemXml ? [{ id: 'item' as const, label: 'Feed item' }] : []),
  ]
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
          {model ? (
            <div role="group" aria-label="Show" className="ml-auto flex gap-4">
              {views.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={`py-0.5 text-[12.5px] ${
                    view === id ? 'font-bold text-ink shadow-[inset_0_-1.5px_0_var(--ink)]' : 'font-medium text-ink-3 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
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
      {answer ? (
        <div data-answer className="flex items-start gap-2.5 border-b border-rule bg-paper px-6 py-2.5 text-[13px] text-ink-2">
          {answer.kind ? (
            <span className="pt-0.5">
              <AnswerIcon kind={answer.kind} />
            </span>
          ) : null}
          <p className="min-w-0 break-words">{answer.line}</p>
        </div>
      ) : null}
      <div ref={board} className="min-h-0 flex-1 overflow-auto px-7 py-9" style={BOARD}>
        {model && view === 'html' ? (
          <Source caption="The html this post would store." text={model.storedHtml || 'Nothing fills the body yet.'} />
        ) : model && view === 'item' && itemXml ? (
          <Source caption="The item as the feed sends it." text={itemXml} />
        ) : (
          <div className={cn(CARD, 'shadow-[0_1px_2px_rgba(15,20,25,0.05),0_16px_40px_-12px_rgba(15,20,25,0.16)]')}>
            {model ? (
              <div data-dimmed={dimmed || undefined} className={dimmed ? 'opacity-40' : undefined}>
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
              </div>
            ) : (
              <div className="px-8 py-16 text-center">
                <p className="text-[13.5px] text-ink-3">
                  In <b className="text-ink">Feed</b>, paste your feed’s address to preview a post.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

export default PostPreview
