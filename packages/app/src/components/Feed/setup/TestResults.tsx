import { useMemo, type FC, type Ref } from 'react'
import { sanitizeHtml } from '@permapress/imprint'
import { AnswerIcon, TestingSpinner } from '~/components/Feed/setup/AnswerIcon'
import { Button, underlineActionClass } from '~/components/ui/button'
import { arweaveRows, filesInBag } from '~/helpers/arweaveRows'
import { appChainProfile } from '~/helpers/chain'
import { stringProp } from '~/helpers/feedMapSources'
import { answerReason, fixFor, staleAdvice, testHeading, type FeedTest, type FeedTestRow, type FixTarget } from '~/helpers/feedTest'
import { ANSWER_LABEL } from '~/helpers/testAnswer'
import { cn } from '~/lib/utils'

type Props = {
  /** The list's heading: takes the focus when a button that was pressed goes away. */
  headingRef?: Ref<HTMLHeadingElement>
  test: FeedTest | null
  /** The settings differ from the ones this test used. */
  stale: boolean
  /** Nothing waits for Save. */
  saved: boolean
  /** The previewed item's key: that row is open. */
  openKey: string | null
  /** Keys in the feed as loaded now; a row outside it can't open. */
  loadedKeys: ReadonlySet<string>
  /** A sample is loading, as for the preview's arrows. */
  selectDisabled: boolean
  canRun: boolean
  onSelect: (key: string) => void
  onFix: (row: FeedTestRow, target: FixTarget) => void
  onTestAgain: (key: string) => void
  onRun: () => void
  onStop: () => void
}

const STORED_LABEL: Record<string, string> = {
  html: 'The post’s text',
  featureImage: 'Feature image',
  audio: 'Audio',
  video: 'Video',
  'inline image': 'Image in the body',
}

/** What publishing the item would write, without a count of records (0236). */
const Writes: FC<{ bag: Record<string, unknown> }> = ({ bag }) => {
  const stored = useMemo(() => arweaveRows(sanitizeHtml(stringProp(bag, 'html')), filesInBag(bag)), [bag])
  return (
    <div className="border-t border-field pt-2.5 text-[12.5px] text-ink-2">
      {stored.length > 0 ? (
        <>
          <p className="mb-0.5 font-semibold text-ink">Would store on Arweave</p>
          <ul className="m-0 mb-2.5 list-none p-0">
            {stored.map((file, i) => (
              <li key={i} className="flex justify-between gap-2.5">
                <span className="shrink-0">{STORED_LABEL[file.kind] ?? file.kind}</span>
                <span className="min-w-0 truncate tabular-nums text-ink-3" title={file.short}>
                  {file.short}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="mb-0.5 font-semibold text-ink">Would record on {appChainProfile.name}</p>
      <p>The post and its first version</p>
    </div>
  )
}

/** Run test's answers in the Publish step: one row per item, the previewed item's open. */
const TestResults: FC<Props> = ({
  headingRef,
  test,
  stale,
  saved,
  openKey,
  loadedKeys,
  selectDisabled,
  canRun,
  onSelect,
  onFix,
  onTestAgain,
  onRun,
  onStop,
}) => {
  const running = Boolean(test?.running)
  const outOfDate = stale && !running
  const didNotRun = test?.problem?.ran === false
  const heading = !test
    ? 'Not tested yet'
    : didNotRun
      ? 'The test didn’t run.'
      : outOfDate
        ? 'Settings changed since this test'
        : testHeading(test)

  /** Under the open row; a running test shows answers alone. */
  const details = (row: FeedTestRow) => {
    const { answer } = row
    if (!answer || running) return null
    if (answer.outcome === 'publish') return answer.bag ? <Writes bag={answer.bag} /> : null
    if (answer.outcome === 'fail') {
      return stale ? null : (
        <Button type="button" variant="outline" size="sm" disabled={!canRun} onClick={() => onTestAgain(row.item.key)}>
          Test again
        </Button>
      )
    }
    const fix = fixFor(answer)
    return fix ? (
      <Button type="button" variant="outline" size="sm" onClick={() => onFix(row, fix)}>
        {fix.label}
      </Button>
    ) : null
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-2.5">
        <h3 ref={headingRef} tabIndex={-1} aria-live="polite" className="outline-none text-[15px] font-bold tracking-tight text-ink">
          {heading}
        </h3>
        {running ? (
          <button type="button" className={cn(underlineActionClass, 'ml-auto text-[12.5px]')} onClick={onStop}>
            Stop
          </button>
        ) : null}
      </div>
      {!test ? (
        <p className="mt-0.5 text-[13.5px] text-ink-2">
          <b className="text-ink">Run test</b> shows what PermaPress would do with the item in the preview and the newest
          others, up to five. It publishes nothing.
        </p>
      ) : null}
      {test && outOfDate && !didNotRun ? <p className="mt-0.5 text-[13.5px] text-ink-2">{staleAdvice(saved)}</p> : null}
      {test?.problem ? (
        <div role="status" className="mt-2 flex gap-2.5 rounded-[10px] border border-line px-3.5 py-3 text-[13px] text-ink-2">
          <span className="pt-0.5">
            <AnswerIcon kind="fail" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words">
              {didNotRun ? null : (
                <>
                  <b className="text-ink">The test stopped.</b>{' '}
                </>
              )}
              {test.problem.reason}
            </p>
            {didNotRun ? (
              <Button type="button" variant="outline" size="sm" className="mt-2" disabled={!canRun} onClick={onRun}>
                Run test again
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {test && test.rows.length > 0 ? (
        <ul className={cn('-mx-2.5 mb-0 mt-3.5 list-none p-0', outOfDate && 'opacity-60')}>
          {test.rows.map((row) => {
            const { key, title } = row.item
            const loaded = loadedKeys.has(key)
            const current = loaded && key === openKey
            const more = current ? details(row) : null
            const testing = row.state === 'testing'
            const reason = row.answer ? answerReason(row.answer) : null
            return (
              <li key={key} className={cn('rounded-[10px] border', current ? 'border-line bg-wash' : 'border-transparent')}>
                <button
                  type="button"
                  aria-expanded={more !== null}
                  aria-current={current || undefined}
                  disabled={!loaded}
                  // Not `disabled`: picking a row loads its sample, and the row keeps the focus.
                  aria-disabled={selectDisabled || undefined}
                  onClick={() => (selectDisabled ? undefined : onSelect(key))}
                  className={cn(
                    'grid w-full grid-cols-[18px_minmax(0,1fr)] gap-x-2.5 rounded-[10px] px-2.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-ink',
                    !current && 'enabled:hover:bg-wash',
                  )}
                >
                  <span className="pt-0.5">
                    {testing ? <TestingSpinner /> : <AnswerIcon kind={row.answer?.outcome ?? 'waiting'} />}
                  </span>
                  <span className="truncate text-[13.5px] font-semibold text-ink">{title}</span>
                  <span className="col-start-2 break-words text-[12.5px] text-ink-2">
                    {testing ? (
                      'Testing…'
                    ) : row.answer ? (
                      <>
                        <b className="font-semibold text-ink">{ANSWER_LABEL[row.answer.outcome]}</b>
                        {reason ? ` · ${reason}` : null}
                      </>
                    ) : (
                      'Waiting'
                    )}
                    {loaded ? null : <span className="block text-ink-3">Not in the loaded feed.</span>}
                  </span>
                </button>
                {more ? <div className="pb-3.5 pl-[39px] pr-3">{more}</div> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {test && test.rows.length > 0 && !running && !stale ? (
        <p className="mt-4.5 max-w-[44ch] border-t border-rule pt-3.5 text-[12.5px] text-ink-2">
          Nothing was published. These items are already in the feed, so turning on won’t publish them. New items will
          follow the same settings.
        </p>
      ) : null}
    </div>
  )
}

export default TestResults
