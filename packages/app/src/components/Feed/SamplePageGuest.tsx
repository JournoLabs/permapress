import { useMemo, type FC } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Masthead } from '@permapress/reader-ui'
import { mediaUrl, publicationPath, type SeedRef } from '@permapress/imprint'
import { Button } from '~/components/ui/button'
import SectionLabel from '~/components/imprint/SectionLabel'
import {
  typesetArchiveHead,
  type SamplePreviewModel,
} from '~/helpers/feedMapSamplePreview'
import {
  sampleGuestViews,
  TEST_PLAN_SUMMARY,
  type FeedMapTestPlan,
  type FeedMapTestPlanRow,
  type SampleGuestMode,
  type SampleGuestView,
} from '~/helpers/feedMapTestPlan'
import { publicHostOrigin } from '~/helpers/publicHost'

function displayHost(url: string): string {
  try {
    const parsed = new URL(url)
    return `${parsed.host}${parsed.pathname}`.replace(/\/$/, '')
  } catch {
    return url
  }
}

type PublicationBit = {
  name?: string
  slug?: string
  seedUid?: string
  logo?: unknown
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: SampleGuestMode
  view: SampleGuestView
  onViewChange: (view: SampleGuestView) => void
  model: SamplePreviewModel | null
  plan: FeedMapTestPlan | null
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
  publicationName: string
  publicationAccent?: string
  publication?: PublicationBit | null
}

const VIEW_LABEL: Record<SampleGuestView, string> = {
  plan: 'Plan',
  page: 'Page',
  html: 'HTML',
  sample: 'Sample',
}

/** One of Plan's two lists: a section label, then a row per write, or a fact when there are none. */
const PlanSection: FC<{ title: string; rows: FeedMapTestPlanRow[]; empty?: string }> = ({
  title,
  rows,
  empty,
}) => (
  <>
    <SectionLabel className="mt-8">{title}</SectionLabel>
    {rows.length === 0 && empty ? (
      <p className="text-[12.5px] leading-snug text-ink-3">{empty}</p>
    ) : (
      <ul className="m-0 list-none p-0">
        {rows.map((row) => (
          <li
            key={`${row.kind}-${row.detail}`}
            className="flex items-baseline justify-between gap-3 border-b border-rule py-2.5"
          >
            <div className="min-w-0">
              <span className="block text-[13.5px] font-semibold tracking-tight text-ink">
                {row.kind}
              </span>
              <span className="mt-0.5 block text-[12.5px] text-ink-2">{row.detail}</span>
            </div>
            <span className="shrink-0 text-[12.5px] text-ink-3">{row.fact}</span>
          </li>
        ))}
      </ul>
    )}
  </>
)

/**
 * Full-viewport guest (0115 / 0116 / 0119 / 0123). Page sets the fragment's head per 0154.
 * Run test: Plan · Page · HTML · Sample. Extract Preview: Page · HTML.
 */
const SamplePageGuest: FC<Props> = ({
  open,
  onOpenChange,
  mode,
  view,
  onViewChange,
  model,
  plan,
  status,
  error,
  publicationName,
  publicationAccent,
  publication,
}) => {
  const seed =
    publication?.seedUid
      ? ({
          seedUid: publication.seedUid,
          data: { name: publication.name, slug: publication.slug },
        } satisfies SeedRef)
      : null
  // The publication's live page, where the run will publish (0182); none on a local chain.
  const pubHref = seed && publicHostOrigin ? `${publicHostOrigin}${publicationPath(seed)}` : undefined
  const logo = mediaUrl(publication?.logo)
  const fromBit = model?.fromOrigin
    ? `From ${model.fromOrigin} · sample item`
    : 'From the sample item'
  const views = sampleGuestViews(mode)
  const activeView = views.includes(view) ? view : views[0]!
  const pageHtml = useMemo(
    () => (model?.storedHtml ? typesetArchiveHead(model.storedHtml, model.head) : ''),
    [model?.storedHtml, model?.head],
  )

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-paper"
        >
          <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2.5 border-b border-rule px-4 py-2.5 sm:px-5">
            <Dialog.Title className="min-w-0 flex-1 text-[12.5px] font-normal leading-snug text-ink-3">
              {model?.sampleUrl ? (
                <>
                  {fromBit}{' '}
                  <a
                    href={model.sampleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[12px] tracking-tight text-ink-2 underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink"
                  >
                    {displayHost(model.sampleUrl)}
                  </a>
                  {' · not published'}
                  {model.imagesAtPublisher ? ' · images still point at the publisher' : ''}
                </>
              ) : (
                `${fromBit} · not published`
              )}
            </Dialog.Title>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {views.map((name) => (
                <Button
                  key={name}
                  type="button"
                  variant="outline"
                  className={
                    activeView === name
                      ? 'bg-ink px-3.5 text-[12.5px] font-bold text-white hover:bg-ink hover:text-white'
                      : 'px-3.5 text-[12.5px] font-bold'
                  }
                  onClick={() => onViewChange(name)}
                >
                  {VIEW_LABEL[name]}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                className="px-3.5 text-[12.5px] font-bold"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-paper">
            {status === 'loading' ? (
              <p className="px-5 py-8 text-[12.5px] text-ink-3">Extracting…</p>
            ) : null}
            {status === 'error' ? (
              <p className="px-5 py-8 text-[12.5px] text-ink-3">{error}</p>
            ) : null}
            {status === 'ready' && activeView === 'plan' ? (
              <div className="mx-auto max-w-[40rem] px-5 py-6 sm:px-8">
                <h2 className="text-[15px] font-semibold tracking-tight text-ink">
                  {plan?.heading ?? 'Publish preview'}
                </h2>
                <p className="mt-2 text-[13.5px] leading-snug text-ink-2">
                  {plan?.summary ?? TEST_PLAN_SUMMARY}
                </p>

                {plan?.skipped || plan?.held || plan?.failed ? null : (
                  <>
                    <PlanSection title="Attestations" rows={plan?.attestations ?? []} />
                    <PlanSection
                      title="Arweave"
                      rows={plan?.arweave ?? []}
                      empty="No bytes to upload on this sample."
                    />
                  </>
                )}
              </div>
            ) : null}
            {status === 'ready' && model && activeView === 'page' ? (
              <>
                <Masthead
                  variant="publication"
                  publicationName={publicationName}
                  publicationAccent={publicationAccent}
                  publicationLogoUrl={logo}
                  publicationHref={pubHref}
                />
                <article className="mx-auto max-w-[720px] px-5 pb-4 pt-10 sm:px-8">
                  <p className="text-[12.5px] font-normal text-ink-3">
                    Sample
                    {model.read ? (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{model.read}</span>
                      </>
                    ) : null}
                  </p>
                  {pageHtml ? (
                    <div
                      className="imprint-prose mt-4"
                      dangerouslySetInnerHTML={{ __html: pageHtml }}
                    />
                  ) : (
                    <p className="mt-4 text-[15px] text-ink-3">No html on this sample.</p>
                  )}
                </article>
                <footer className="mt-16 border-t border-rule">
                  <div className="mx-auto max-w-[720px] px-5 py-10 sm:px-8">
                    <p className="max-w-[42ch] text-[12.5px] leading-relaxed text-ink-3">
                      The sample above is the html we would store, typeset for reading. It is not
                      published; this setting of it isn’t either.
                    </p>
                  </div>
                </footer>
              </>
            ) : null}
            {status === 'ready' && activeView === 'html' ? (
              <div className="mx-auto max-w-[52rem] px-5 py-6 sm:px-8">
                <p className="text-[12.5px] leading-snug text-ink-3">
                  {model?.fromOrigin
                    ? 'This is the extracted HTML from that URL.'
                    : 'This is the html field we would store.'}
                </p>
                {model?.storedHtml ? (
                  <pre className="mt-4 whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed tracking-tight text-ink">
                    {model.storedHtml}
                  </pre>
                ) : (
                  <p className="mt-4 text-[12.5px] text-ink-3">No html on this sample.</p>
                )}
              </div>
            ) : null}
            {status === 'ready' && activeView === 'sample' ? (
              <div className="mx-auto max-w-[52rem] px-5 py-6 sm:px-8">
                <p className="text-[12.5px] leading-snug text-ink-3">
                  {plan?.sampleXml
                    ? 'This is the feed item the map was applied to.'
                    : 'Sample XML was not kept for this item.'}
                </p>
                {plan?.sampleXml ? (
                  <pre className="mt-4 whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed tracking-tight text-ink">
                    {plan.sampleXml}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default SamplePageGuest
