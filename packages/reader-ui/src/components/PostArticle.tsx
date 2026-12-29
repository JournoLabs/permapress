import type { FC, ReactNode } from 'react'
import {
  identityAvatarUrl,
  identityName,
  identityPath,
  publicationName,
  seedAccent,
  type SeedRef,
} from '@permapress/imprint'
import Mark from './Mark'

export type PostAuthorSeed = SeedRef & {
  /** The app's local portrait, a bare `<img>`; drawn in the mark's place (0179). */
  avatar?: ReactNode
  /** The title keeping this stand-in (0246): printed under the byline, and no portrait. */
  keptBy?: SeedRef | null
  /** False when the site has no page for them: the name prints without a link (0357). */
  linked?: boolean
}

/** *byline kept by {title}*, naming the people when only some of a joint byline are stand-ins. */
function keptByLine(authors: PostAuthorSeed[]): string | null {
  const kept = authors.filter((a) => a.keptBy)
  if (kept.length === 0) return null
  const titles = [...new Set(kept.map((a) => publicationName(a.keptBy!.data)))]
  const by = titles.join(' and ')
  if (kept.length === authors.length && titles.length === 1) return `byline kept by ${by}`
  return kept
    .map((a) => `${identityName(a.data)}: byline kept by ${publicationName(a.keptBy!.data)}`)
    .join(' · ')
}

export type PostArticleProps = {
  title: string
  summary: string
  feature: string | null
  /** Already sanitized HTML. */
  body: string
  publishedDate: string
  read: string
  authors: PostAuthorSeed[]
  /**
   * A preview of words that are not published (0179): the dateline reads
   * *Preview · {read}*. The app passes `featureMedia`, a bare `<img>`, because its feature is a
   * local file until Publish.
   */
  specimen?: boolean
  featureMedia?: ReactNode
  /** An earlier version is on the page (0253): its date, and where the current one is. */
  olderVersion?: { date: string; currentHref: string }
  /**
   * The app's Auto-publish preview (0298): each part carries `data-map-field`, the post field
   * that fills it, so the page can link it to its map row.
   */
  fieldMarks?: boolean
}

const PostArticle: FC<PostArticleProps> = ({
  title,
  summary,
  feature,
  body,
  publishedDate,
  read,
  authors,
  specimen = false,
  featureMedia,
  olderVersion,
  fieldMarks = false,
}) => {
  const mark = (field: string) => (fieldMarks ? { 'data-map-field': field } : {})
  const keptBy = keptByLine(authors)
  return (
    <article className="mx-auto max-w-[720px] px-5 pb-4 pt-10 sm:px-8">
      {olderVersion ? (
        <p className="mb-6 flex flex-wrap gap-x-3 gap-y-1 border-b border-rule pb-3.5 text-[13.5px] text-ink-2">
          <span>You are reading the version from {olderVersion.date}. The post has changed since.</span>
          <a href={olderVersion.currentHref} className="font-semibold text-ink underline decoration-line underline-offset-2">
            Read the current version
          </a>
        </p>
      ) : null}
      <h1 className="text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink" {...mark('title')}>
        {title}
      </h1>
      {summary ? (
        <p className="mt-[18px] text-[19px] leading-relaxed text-ink-2" {...mark('summary')}>
          {summary}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {authors.length > 0 ? (
          <div className="flex -space-x-2">
            {authors.map((a) =>
              a.avatar ? (
                <span
                  key={a.seedUid}
                  className="block size-8 overflow-hidden rounded-full bg-wash ring-2 ring-paper *:h-full *:w-full *:object-cover"
                >
                  {a.avatar}
                </span>
              ) : (
                <Mark
                  key={a.seedUid}
                  kind="identity"
                  name={identityName(a.data)}
                  accent={seedAccent('identity', a)}
                  imageUrl={a.keptBy ? null : identityAvatarUrl(a.data)}
                  size={32}
                  className="ring-2 ring-paper"
                />
              ),
            )}
          </div>
        ) : null}
        <div className="min-w-0">
          {authors.length > 0 ? (
            <div
              className="flex flex-wrap items-center gap-1.5 text-[14.5px] font-bold leading-none tracking-[-0.012em] text-ink"
              {...mark('authors')}
            >
              {authors.map((a, i) => (
                <AuthorName key={a.seedUid} author={a} showAnd={i > 0} />
              ))}
            </div>
          ) : null}
          {keptBy ? <p className="mt-[3px] text-[12.5px] text-ink-3">{keptBy}</p> : null}
          <div className="mt-[3px] flex flex-wrap items-center gap-[7px] text-[12.5px] font-normal text-ink-3">
            {specimen ? (
              <span>Preview</span>
            ) : (
              <button
                type="button"
                className="inline-flex items-center bg-transparent p-0 text-[12.5px] font-normal text-ink-3 hover:underline"
                popoverTarget="record-panel"
                aria-haspopup="dialog"
              >
                Published {publishedDate}
              </button>
            )}
            <span aria-hidden="true">·</span>
            <span>{read}</span>
          </div>
        </div>
      </div>

      {featureMedia ? (
        <figure className="mt-8 overflow-hidden rounded-2xl *:w-full *:object-cover" {...mark('featureImage')}>
          {featureMedia}
        </figure>
      ) : feature ? (
        <figure className="mt-8" {...mark('featureImage')}>
          <img src={feature} alt="" className="w-full rounded-2xl object-cover" />
        </figure>
      ) : null}

      {body ? (
        <div className="imprint-prose mt-9" dangerouslySetInnerHTML={{ __html: body }} {...mark('html')} />
      ) : (
        <p className="mt-9 text-[15px] text-ink-3">No body on this record.</p>
      )}
    </article>
  )
}

function AuthorName({
  author,
  showAnd,
}: {
  author: PostAuthorSeed
  showAnd: boolean
}): ReactNode {
  return (
    <>
      {showAnd ? <span className="font-normal leading-none text-ink-3">and</span> : null}
      {author.linked === false ? (
        <span className="inline-flex items-center gap-1.5">{identityName(author.data)}</span>
      ) : (
        <a
          href={identityPath(author)}
          className="inline-flex items-center gap-1.5 text-ink no-underline hover:underline"
        >
          {identityName(author.data)}
        </a>
      )}
    </>
  )
}

export default PostArticle
