import { useEffect, useRef, useState, type FC, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { useFullScreen } from '~/components/Layout/AppLayout'
import { InfoPopover } from '~/components/imprint'
import { appChainProfile } from '~/helpers/chain'
import { escapeAttr } from '~/helpers/fieldSelector'
import { stepForField, type FeedMapStep, type FeedMapStepId } from '~/helpers/feedMapSteps'

export type FeedMapTab = 'setup' | 'items' | 'republish'

/** What to do in each step, behind the ⓘ beside its name. */
const STEP_INFO: Record<FeedMapStepId, ReactNode> = {
  feed: (
    <p>
      Paste your RSS feed’s address. The feed loads on its own; use the arrows over the preview to see how each item
      will look once it’s published.
    </p>
  ),
  when: (
    <p>
      Choose <b>All items</b>, or <b>Only some items</b> and say which. Items that don’t match are skipped and never
      published.
    </p>
  ),
  shape: (
    <p>
      Choose which part of the feed fills each part of the post, or start with <b>Auto-map</b>. Point at the preview to
      find the row behind any part of it.
    </p>
  ),
  authors: (
    <p>
      Point each author the feed prints to one of your identities, or make a new one. Under the list, choose what
      happens to an item whose author points to nobody yet.
    </p>
  ),
  publication: (
    <p>Choose the publication these posts go into, or create one. Its name and mark head every post.</p>
  ),
  publish: (
    <>
      <p>
        Choose <b>Turn on</b> to start. New items that match then become posts in your publication. <b>Pause</b>{' '}
        stops it.
      </p>
      <p>
        Each post’s text and files are stored on Arweave, and each version gets a record on {appChainProfile.name}, signed for your
        wallet. <b>Unpublish</b> takes a page off the host; the stored bytes stay.
      </p>
    </>
  ),
}

/** The field under the pointer: a part of the post, or a map row in the settings. */
function fieldAt(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const el = target.closest('.setup-post [data-map-field], .setup-settings [data-property-name]')
  return el?.getAttribute('data-map-field') ?? el?.getAttribute('data-property-name') ?? null
}

type Props = {
  /** Over everything: support mode's line (0219). */
  banner?: ReactNode
  title: string
  /** Under the title, only when there is something to say (a support change, 0219). */
  description?: ReactNode
  /** The verbs and their facts (0118), in the page head (0298). */
  verbs: ReactNode
  /** More (0158). */
  more?: ReactNode
  tab: FeedMapTab
  onTab: (tab: FeedMapTab) => void
  /** Items waiting on the author, shown on the Items tab (0138). */
  itemsWaiting: number
  steps: FeedMapStep[]
  current: FeedMapStepId
  onStep: (id: FeedMapStepId) => void
  /** Over the step's settings: the way back to the test that sent the author here. */
  note?: ReactNode
  settings: ReactNode
  /** The map row a test's fix is about: scrolled to once per token, and marked while set. */
  focusRow?: { field: string; token: number } | null
  /** Each new value brings the post into view where it sits under the settings. */
  scrollToPost?: number
  preview: ReactNode
  items: ReactNode
  /** The Re-publish tab (plan 4): its label and what it holds. Absent, there is no third tab. */
  republish?: { label: string; content: ReactNode }
}

/**
 * The Auto-publish page as steps, one step's settings, and the post (0298). Setup is three
 * panels on layered surfaces; Items is the runs on a tab of their own. The page takes the whole
 * window: no top bar or left nav, and the crumb is the way back to the list.
 */
const SetupLayout: FC<Props> = ({
  banner,
  title,
  description,
  verbs,
  more,
  tab,
  onTab,
  itemsWaiting,
  steps,
  current,
  onStep,
  note,
  settings,
  focusRow = null,
  scrollToPost = 0,
  preview,
  items,
  republish,
}) => {
  useFullScreen()
  const step = steps.find((s) => s.id === current) ?? steps[0]!
  const panels = useRef<HTMLDivElement>(null)
  const [linked, setLinked] = useState<string | null>(null)
  const scrollToRow = useRef<string | null>(null)

  // Hover links (0298): the part of the post, its map row, and the step that sets it when that
  // step isn't open, all marked `data-linked`. The post's markup is set as HTML, so this is DOM.
  useEffect(() => {
    const root = panels.current
    if (!root) return
    for (const el of Array.from(root.querySelectorAll('[data-linked]'))) el.removeAttribute('data-linked')
    if (!linked) return
    const field = escapeAttr(linked)
    const owner = stepForField(linked)
    const selectors = [`.setup-post [data-map-field="${field}"]`, `.setup-settings [data-property-name="${field}"]`]
    if (owner !== step.id) selectors.push(`.setup-steps [data-step="${owner}"]`)
    for (const el of Array.from(root.querySelectorAll(selectors.join(', ')))) el.setAttribute('data-linked', '')
  }, [linked, step.id, tab])

  const showRow = (field: string) =>
    panels.current
      ?.querySelector(`.setup-settings [data-property-name="${escapeAttr(field)}"]`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })

  // Run on every render: the mapper draws its own rows, so a mark set once could be lost.
  const focusField = focusRow?.field ?? null
  useEffect(() => {
    const rows = panels.current?.querySelectorAll('.setup-settings [data-property-name]') ?? []
    for (const el of Array.from(rows)) {
      el.toggleAttribute('data-flagged', el.getAttribute('data-property-name') === focusField)
    }
  })
  useEffect(() => {
    if (!focusField) return
    const frame = requestAnimationFrame(() => showRow(focusField))
    return () => cancelAnimationFrame(frame)
  }, [focusField, focusRow?.token, step.id])

  useEffect(() => {
    if (!scrollToPost) return
    const post = panels.current?.querySelector('.setup-post')
    const above = panels.current?.querySelector('.setup-settings')
    if (!post || !above || post.getBoundingClientRect().top < above.getBoundingClientRect().bottom) return
    post.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }, [scrollToPost])

  // After a click in the post opens another step, bring its row into view.
  useEffect(() => {
    const field = scrollToRow.current
    if (!field) return
    scrollToRow.current = null
    requestAnimationFrame(() => showRow(field))
  }, [step.id])

  const onPointerOver = (e: PointerEvent) => {
    const field = fieldAt(e.target)
    if (field !== linked) setLinked(field)
  }

  /** A click on a part of the post opens the step that sets it. Links in the post don't navigate. */
  const onPostClick = (e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target.closest('.setup-post [data-map-field]') : null
    if (!el) return
    e.preventDefault()
    const field = el.getAttribute('data-map-field')!
    const owner = stepForField(field)
    if (owner === step.id) showRow(field)
    else {
      scrollToRow.current = field
      onStep(owner)
    }
  }
  const tabClass = (on: boolean) =>
    `px-3 py-2.5 text-[13.5px] font-semibold ${on ? 'text-ink shadow-[inset_0_-2px_0_var(--ink)]' : 'text-ink-3 hover:text-ink'}`

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      {banner ? <div className="border-b border-line px-5 py-3">{banner}</div> : null}
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-5 py-2.5">
        <div className="min-w-0">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <Link
              to="/auto-publish"
              className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ink-2 hover:text-ink"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back to Auto-publish
            </Link>
            <span aria-hidden className="text-ink-3">
              /
            </span>
            <h1 className="truncate text-[15px] font-bold tracking-tight text-ink">{title}</h1>
          </div>
          {description ? <div className="text-[12.5px] text-ink-3">{description}</div> : null}
        </div>
        <nav className="flex gap-1" aria-label="Sections">
          <button type="button" className={tabClass(tab === 'setup')} aria-current={tab === 'setup' ? 'page' : undefined} onClick={() => onTab('setup')}>
            Setup
          </button>
          <button type="button" className={tabClass(tab === 'items')} aria-current={tab === 'items' ? 'page' : undefined} onClick={() => onTab('items')}>
            Items
            {itemsWaiting > 0 ? (
              <span className="ml-1.5 rounded-full bg-ink px-1.5 py-px text-[11px] font-bold text-white">{itemsWaiting}</span>
            ) : null}
          </button>
          {republish ? (
            <button
              type="button"
              className={tabClass(tab === 'republish')}
              aria-current={tab === 'republish' ? 'page' : undefined}
              onClick={() => onTab('republish')}
            >
              {republish.label}
            </button>
          ) : null}
        </nav>
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">{verbs}</div>
        {more}
      </header>

      {tab === 'items' ? (
        <div className="mx-auto w-full max-w-4xl px-6 py-8">{items}</div>
      ) : tab === 'republish' && republish ? (
        <div className="flex min-h-0 flex-1 flex-col">{republish.content}</div>
      ) : (
        <div
          ref={panels}
          className="flex min-h-0 flex-1 flex-wrap"
          onPointerOver={onPointerOver}
          onPointerLeave={() => setLinked(null)}
        >
          <nav aria-label="Steps" className="setup-steps w-full shrink-0 border-b border-line bg-wash px-3 py-5 lg:w-[232px] lg:border-b-0 lg:border-r">
            <ol className="m-0 list-none p-0">
              {steps.map((s, i) =>
                s.open ? (
                  <li key={s.id}>
                    <button
                      type="button"
                      data-step={s.id}
                      aria-current={s.id === step.id ? 'step' : undefined}
                      onClick={() => onStep(s.id)}
                      className={`relative flex w-full items-start gap-3 rounded-[10px] px-2.5 py-2.5 text-left ${
                        s.id === step.id ? 'bg-paper shadow-[0_0_0_1px_var(--line)]' : 'hover:bg-paper/70'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] bg-paper font-mono text-[11px] ${
                          s.id === step.id ? 'border-ink text-ink' : 'border-field text-ink-3'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13.5px] text-ink ${s.id === step.id ? 'font-bold' : 'font-semibold'}`}>{s.name}</span>
                        <span className="mt-0.5 block text-[12px] text-ink-3 [overflow-wrap:anywhere] lg:truncate">{s.fact}</span>
                      </span>
                      {s.waiting > 0 ? (
                        <span className="mt-1 rounded-full bg-ink px-1.5 py-px text-[11px] font-bold text-white">{s.waiting}</span>
                      ) : null}
                    </button>
                  </li>
                ) : (
                  // Not open yet (0139): drawn in its place, dimmed, and not a button.
                  <li key={s.id} className="flex items-start gap-3 px-2.5 py-2.5 opacity-55" aria-disabled="true">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-field font-mono text-[11px] text-ink-3">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 pt-0.5">
                      <span className="block text-[13.5px] font-semibold text-ink-3">{s.name}</span>
                      <span className="mt-0.5 block text-[12px] text-ink-3 [overflow-wrap:anywhere] lg:truncate">{s.fact}</span>
                    </span>
                  </li>
                ),
              )}
            </ol>
          </nav>

          <section
            aria-label={step.name}
            className={`setup-settings w-full min-w-0 shrink-0 border-b border-line bg-paper lg:border-b-0 lg:border-r ${
              step.id === 'shape' ? 'lg:w-[min(46rem,52vw)]' : 'lg:w-[min(30rem,40vw)]'
            }`}
          >
            <div className="flex items-center gap-1.5 px-6 pt-6">
              <h2 className="text-[21px] font-bold tracking-tight text-ink">{step.name}</h2>
              <InfoPopover label={`About ${step.name}`}>{STEP_INFO[step.id]}</InfoPopover>
            </div>
            <div className="px-6 pb-8 pt-5">
              {note ? <div className="mb-5">{note}</div> : null}
              {settings}
            </div>
          </section>

          {/* Clicks in the post are handled here; the post's parts are not buttons, Steps is the keyboard path. */}
          <div className="setup-post flex min-h-[32rem] min-w-0 flex-1 basis-[28rem] flex-col" onClick={onPostClick}>
            {preview}
          </div>
        </div>
      )}
    </div>
  )
}

export default SetupLayout
