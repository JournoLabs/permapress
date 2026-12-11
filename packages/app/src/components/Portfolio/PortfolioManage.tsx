import { FC, MutableRefObject, Profiler, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Form } from 'react-final-form'
import { useItemProperty } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { PORTFOLIO_VIEWS, portfolioViewLabel, type PortfolioView } from '@permapress/imprint'
import { EllipsisVerticalIcon } from 'lucide-react'
import FormField from '~/components/Form/FormField'
import ArrivingRow from '~/components/Page/ArrivingRow'
import PortfolioClipRow, { ClipTitle } from '~/components/Portfolio/PortfolioClipRow'
import PortfolioDetailsSheet from '~/components/Portfolio/PortfolioDetailsSheet'
import PortfolioItemSheet, { ItemSheetFrame, useSheetPresence } from '~/components/Portfolio/PortfolioItemSheet'
import YourPostsPicker from '~/components/Portfolio/YourPostsPicker'
import { itemText, sectionLabel } from '~/components/Portfolio/portfolioSectionLabel'
import { onPerfRender, usePerfTrace, usePerfWhy } from '~/helpers/perfProfile'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import {
  createPortfolioSection,
  ensurePortfolioHasSection,
  moveToSection,
  portfolioClipUrls,
  removePortfolioSection,
  sweepOrphanedDrafts,
} from '~/helpers/createPortfolio'
import {
  FEATURED_MAX,
  entryNamesItem,
  listEntryId,
  moveInList,
  neighbourSection,
  readRelationList,
  reorderClip,
} from '~/helpers/portfolioLists'
import { portfolioStore, relationListField, setItemValue } from '~/helpers/portfolioStore'
import {
  parseAddWork,
  parseDroppedFiles,
  refusedFilesSentence,
  sectionNameIdeas,
  skippedHeading,
  skipReasonFact,
  type ParsedWork,
} from '~/helpers/portfolioWork'
import { attempt, failureToast } from '~/helpers/toast'
import { useIsItemOwned } from '~/hooks/useIsItemOwned'
import { useListMotion } from '~/hooks/useListMotion'
import { useFeaturedClips, usePortfolioSections, useSectionClipIds, useSectionClips } from '~/hooks/usePortfolio'
import { cn } from '~/lib/utils'
import { buttonVariants, underlineActionClass } from '~/components/ui/button'
import { useAddPortfolioWork } from '~/services/addPortfolioWork/useAddPortfolioWork'

const FEATURED_TAB = 'featured'
/** The tab of a section still being created, before it has an id. */
const NEW_SECTION_TAB = 'new-section'
const CLIP_DRAG_TYPE = 'application/x-permapress-clip'

const pill = buttonVariants({ variant: 'outline', size: 'chip' })
const underline = underlineActionClass
const fact = 'm-0 text-[12.5px] leading-[1.55] text-ink-3'

type Drag = { clip: IItem<any>; from: IItem<any> } | null
type Selection = { clip: IItem<any>; section: IItem<any> | undefined } | null

/** Whether the page has Details open, and whether with Name focused (*Add a name*, 0208). */
/** Open, or open with a field focused: the head's name and description open it at theirs (0214). */
export type DetailsOpen = 'open' | 'name' | 'description' | null

/** What the one sheet holds: an item, or the portfolio's Details (principle 82). */
type SheetContent =
  | { kind: 'item'; selection: NonNullable<Selection> }
  | { kind: 'details'; focus?: 'name' | 'description' }

function sectionOf(sections: readonly IItem<any>[], clip: IItem<any>): IItem<any> | undefined {
  return sections.find((s) =>
    readRelationList(relationListField(s, 'clips')).some((id) => entryNamesItem(id, clip)),
  )
}

function hasImage(clip: IItem<any>): boolean {
  const value = itemText(clip, 'image')
  return value.trim() !== ''
}

/**
 * Reports whether a clip has an image as its image property changes, the way its row reads it, so
 * the section's Gallery check follows an image added in the sheet (0209).
 */
const ClipImageWatch: FC<{ clip: IItem<any>; onChange: (key: string, has: boolean) => void }> = ({
  clip,
  onChange,
}) => {
  const { property } = useItemProperty({
    seedLocalId: clip.seedLocalId || undefined,
    seedUid: clip.seedUid,
    propertyName: 'image',
  })
  const has = property?.value != null && String(property.value).trim() !== ''
  const key = itemKey(clip)
  useEffect(() => onChange(key, has), [onChange, key, has])
  return null
}

/**
 * An item's identity on this page: React keys, row motion, the open tab. Not `listEntryId`: that
 * turns from the local id to the uid when Publish lands, which read as a row leaving and a copy
 * arriving, and remounted the open section's panel mid-Publish.
 */
function itemKey(item: IItem<any>): string {
  return item.seedLocalId || item.seedUid || ''
}

/**
 * A list of clips that arrive and leave while the author is looking (0166, 0168). It has settled
 * once every listed clip has loaded; until then nothing moves (M1).
 */
function useClipRowMotion(clips: IItem<any>[], listedCount: number) {
  return useListMotion(clips, itemKey, clips.length >= listedCount)
}

/* ------------------------------------------------------------------ tabs */

const SectionTab: FC<{
  section: IItem<any>
  selected: boolean
  over: boolean
  onSelect: () => void
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: () => void
  onDrop: (e: React.DragEvent) => void
}> = ({ section, selected, over, onSelect, onDragOver, onDragLeave, onDrop }) => {
  // The name follows the field as it is typed (0201).
  const { property } = useItemProperty({
    seedLocalId: section.seedLocalId || undefined,
    seedUid: section.seedUid,
    propertyName: 'name',
  })
  const name = typeof property?.value === 'string' ? property.value.trim() : ''
  // The listed ids, not the loaded clips: a tab never loads another section's clips.
  const count = useSectionClipIds(section).length
  return (
    <TabButton selected={selected} over={over} onClick={onSelect} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <span className={cn(!name && 'italic text-ink-3')}>{name || 'Untitled'}</span>
      <span className="ml-1.5 font-semibold tabular-nums text-ink-3">{count}</span>
    </TabButton>
  )
}

const TabButton: FC<{
  selected?: boolean
  over?: boolean
  muted?: boolean
  disabled?: boolean
  onClick: () => void
  onDragOver?: (e: React.DragEvent) => void
  onDragLeave?: () => void
  onDrop?: (e: React.DragEvent) => void
  children: React.ReactNode
}> = ({ selected, over, muted, disabled, onClick, onDragOver, onDragLeave, onDrop, children }) => (
  <button
    type="button"
    role="tab"
    aria-selected={selected ?? false}
    disabled={disabled}
    onClick={onClick}
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    className={cn(
      // Tabs are ink: the selected tab is ink text over a 2px ink rule (0201).
      '-mb-px whitespace-nowrap rounded-t-[6px] border-b-2 border-transparent px-3 pt-2.5 pb-[9px] text-[14px] font-semibold text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
      selected && 'border-ink font-bold text-ink',
      muted && 'text-ink-3',
      over && 'bg-wash text-ink',
    )}
  >
    {children}
  </button>
)

/* ------------------------------------------------------------------ one section */

const AddWork: FC<{
  section: IItem<any>
  sections: IItem<any>[]
  lede: boolean
  canCancel: boolean
  onDone: () => void
  /**
   * Keeps the field open once the section has rows: while Add runs (an empty section's field would
   * otherwise unmount as the first row arrives) and while it holds lines that weren't added (0268).
   */
  onKeepOpen: () => void
  /** The sentence under the section about dropped files (0197); cleared when links are added. */
  setNotice: (notice: string | null) => void
}> = ({ section, sections, lede, canCancel, onDone, onKeepOpen, setNotice }) => {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [postsOpen, setPostsOpen] = useState(false)
  // What the last Add left in the field, and why (0268).
  const [result, setResult] = useState<{ added: number; skipped: ParsedWork['skipped'] } | null>(null)
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const { addLinks } = useAddPortfolioWork()
  const key = itemKey(section)
  // A line's reason shows until that line is edited or removed.
  const lines = new Set(text.split(/\r?\n/).map((l) => l.trim()))
  const skipped = result?.skipped.filter((s) => lines.has(s.line)) ?? []

  const add = async () => {
    if (busy) return
    setBusy(true)
    onKeepOpen()
    try {
      const parsed = parseAddWork(text, await portfolioClipUrls(sections))
      if (parsed.urls.length) await addLinks(section, parsed.urls)
      setNotice(null)
      if (!parsed.skipped.length) {
        setText('')
        setResult(null)
        onDone()
        return
      }
      // Lines that weren't added stay in the field, each named with why under it (0268).
      setText(parsed.skipped.map((s) => s.line).join('\n'))
      setResult({ added: parsed.urls.length, skipped: parsed.skipped })
      fieldRef.current?.focus()
    } catch (err) {
      console.warn('Add work failed', err)
      failureToast('Couldn’t add that work. Nothing was added after the error.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="mt-3.5 rounded-[6px] bg-wash px-4 py-3.5">
        {lede ? (
          <p className="m-0 mb-3 max-w-[56ch] text-[15px] text-ink-2">
            Add work you’ve published anywhere. Paste links to articles, episodes, videos or posts,
            one per line, or drop photos, PDFs and audio here. Pages are kept as a dated copy.
          </p>
        ) : null}
        <div className="flex flex-wrap items-end gap-2.5">
          <label htmlFor={`add-${key}`} className="min-w-[220px] flex-1">
            <span className="mb-1 block text-[12px] font-semibold text-ink-2">Add work</span>
            <textarea
              ref={fieldRef}
              id={`add-${key}`}
              aria-invalid={skipped.length > 0 || undefined}
              aria-describedby={skipped.length ? `add-${key}-skipped` : undefined}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault()
                  void add()
                }
              }}
              rows={Math.max(1, Math.min(5, text.split('\n').length))}
              placeholder="Paste links, one per line"
              className="block w-full resize-y border-0 border-b border-field bg-transparent py-1.5 font-mono text-[12.5px] leading-[1.6] text-ink placeholder:text-ink-3 focus:border-b-2 focus:border-ink focus:pb-[5px] focus:outline-none"
            />
          </label>
          {/* Add is ink; Publish is the page's one --press fill (0197). */}
          <button
            type="button"
            disabled={busy || !text.trim()}
            onClick={() => void add()}
            className={cn(buttonVariants({ size: 'verb' }), 'bg-ink hover:bg-ink')}
          >
            Add
          </button>
          {canCancel ? (
            <button
              type="button"
              onClick={() => {
                setText('')
                setResult(null)
                setNotice(null)
                onDone()
              }}
              className="px-0.5 py-1 text-[13px] font-semibold text-ink-2 hover:text-ink"
            >
              Cancel
            </button>
          ) : null}
        </div>
        {/* Each line not added, as it stands in the field, with why. Ink, not a warning colour (principle 12). */}
        <div id={`add-${key}-skipped`} aria-live="polite">
          {result && skipped.length ? (
            <div className="mt-2.5">
              <p className="m-0 text-[13px] font-semibold text-ink">
                {skippedHeading(result.added, skipped.length)}
              </p>
              <ul className="m-0 mt-1.5 list-none p-0">
                {skipped.map((s, i) => (
                  <li key={`${i}-${s.line}`} className="mt-1 text-[12.5px] leading-[1.5] first:mt-0">
                    <span className="break-all font-mono text-ink">{s.line}</span>
                    <span className="text-ink-2"> · {skipReasonFact(s.reason)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        {/* The other route into a portfolio, named in one sentence under the field (0197, 0207). */}
        <p className="m-0 mt-2.5 text-[12.5px] text-ink-3">
          {postsOpen ? (
            <button type="button" className={underline} onClick={() => setPostsOpen(false)}>
              Hide your posts
            </button>
          ) : (
            <>
              Or add one of{' '}
              <button type="button" className={underline} aria-expanded={false} onClick={() => setPostsOpen(true)}>
                your posts
              </button>
              .
            </>
          )}
        </p>
        {postsOpen ? (
          <YourPostsPicker
            section={section}
            sections={sections}
            onAdded={() => {
              setPostsOpen(false)
              setNotice(null)
              onDone()
            }}
          />
        ) : null}
      </div>
    </>
  )
}

const SectionPanel: FC<{
  portfolio: IItem<any>
  section: IItem<any>
  sections: IItem<any>[]
  selected: Selection
  onSelect: (clip: IItem<any>) => void
  /** Shows another section: the neighbour as this one is removed, or this one again if that fails. */
  onShowSection: (section: IItem<any>) => void
  focusName: boolean
  onFocused: () => void
  dragRef: MutableRefObject<Drag>
}> = ({ portfolio, section, sections, selected, onSelect, onShowSection, focusName, onFocused, dragRef }) => {
  const key = itemKey(section)
  const { clips, order, ids: listedIds } = useSectionClips(section)
  const motion = useClipRowMotion(clips, listedIds.length)
  const { property: nameProperty } = useItemProperty({
    seedLocalId: section.seedLocalId || undefined,
    seedUid: section.seedUid,
    propertyName: 'name',
  })
  const { property: viewProperty } = useItemProperty({
    seedLocalId: section.seedLocalId || undefined,
    seedUid: section.seedUid,
    propertyName: 'layout',
  })
  const name = typeof nameProperty?.value === 'string' ? nameProperty.value : ''
  const view = (PORTFOLIO_VIEWS as readonly string[]).includes(String(viewProperty?.value))
    ? (viewProperty!.value as PortfolioView)
    : 'list'

  const [adding, setAdding] = useState(false)
  const [galleryWhy, setGalleryWhy] = useState(false)
  // Each clip's image, as its watcher last reported it; until then, as the item holds it now.
  const [images, setImages] = useState<Record<string, boolean>>({})
  const onImage = useCallback(
    (clipKey: string, has: boolean) => setImages((prev) => (prev[clipKey] === has ? prev : { ...prev, [clipKey]: has })),
    [],
  )
  const [overRow, setOverRow] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [filesOver, setFilesOver] = useState(false)
  const { addFiles } = useAddPortfolioWork()
  const nameWrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setAdding(false)
    setGalleryWhy(false)
    setNotice(null)
  }, [key])

  useEffect(() => {
    if (!focusName) return
    const input = nameWrap.current?.querySelector('input')
    if (!input) return
    input.focus()
    onFocused()
  }, [focusName, onFocused, nameProperty])

  const nameInitial = useMemo(() => ({ [`section-name-${key}`]: name }), [key, name])

  // When the rows appear after the page opens, and how many.
  usePerfTrace('manage.rows', motion.rows.length)
  usePerfWhy('sectionPanel', {
    portfolio,
    section,
    sections,
    selected,
    onSelect,
    onShowSection,
    focusName,
    onFocused,
    clips,
    order,
    listedIds,
    nameProperty,
    viewProperty,
    rows: motion.rows,
    arrivals: motion.arrivals,
    leaving: motion.leaving,
    adding,
    galleryWhy,
    overRow,
    notice,
    filesOver,
  })

  const empty = clips.length === 0
  // Add work opens again once the last row has finished leaving (0168: the empty state waits).
  const open = (empty && motion.leaving.size === 0) || adding
  const index = sections.findIndex((s) => itemKey(s) === key)
  const noImage = clips.filter((c) => !(images[itemKey(c)] ?? hasImage(c)))
  const galleryOk = clips.length > 0 && noImage.length === 0
  const ideas = name.trim() ? [] : sectionNameIdeas(sections.map((s) => itemText(s, 'name')))

  const setView = async (next: PortfolioView) => {
    if (next === 'gallery' && !galleryOk) {
      setGalleryWhy(true)
      return
    }
    setGalleryWhy(false)
    await attempt('Set view', 'Couldn’t change how this section is shown. Nothing changed.', () =>
      setItemValue(section, 'layout', next),
    )
  }

  const moveSection = async (delta: number) => {
    await attempt('Move section', 'Couldn’t move the section. The order didn’t change.', () =>
      moveInList(portfolioStore, portfolio, 'sections', section, index + delta),
    )
  }

  const removeSection = async () => {
    // The section leaves the tabs the moment the list is assigned, so show the neighbour it moves
    // to first. Switching after the save left the page on the first section in between.
    const neighbour = neighbourSection(sections, section)
    if (!neighbour) return
    onShowSection(neighbour)
    const removed = await removePortfolioSection(portfolio, sections, section, {
      section: sectionLabel(section),
      neighbour: (n) => sectionLabel(n),
    })
    if (!removed) onShowSection(section)
  }

  const setName = async (next: string) => {
    await attempt('Name section', 'Couldn’t name the section.', () => setItemValue(section, 'name', next))
  }

  const sortByDate = async () => {
    await attempt('Sort by date', 'Couldn’t sort the section by date.', () =>
      setItemValue(section, 'order', 'date'),
    )
  }

  // Files dropped anywhere on the section are added like links (0197). Row drags carry no files.
  const carriesFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes('Files')

  const dropFiles = async (list: FileList) => {
    const parsed = parseDroppedFiles(Array.from(list))
    setNotice(refusedFilesSentence(parsed))
    if (!parsed.files.length) return
    const added = await attempt('Adding files', 'Couldn’t add those files. Nothing was added after the error.', async () => {
      await addFiles(section, parsed.files)
      return true
    })
    if (added) setAdding(false)
  }

  const dropOnRow = async (target: IItem<any>) => {
    const drag = dragRef.current
    dragRef.current = null
    setOverRow(null)
    if (!drag || itemKey(drag.from) !== key || listEntryId(drag.clip) === listEntryId(target)) return
    const to = clips.findIndex((c) => listEntryId(c) === listEntryId(target))
    await attempt('Reorder', 'Couldn’t move that. The order didn’t change.', () =>
      reorderClip(portfolioStore, section, clips, drag.clip, to),
    )
  }

  return (
    <section
      className={cn('mt-6', filesOver && 'rounded-[6px] outline-2 outline-offset-8 outline-dashed outline-ink-3')}
      aria-label={sectionLabel(section)}
      onDragOver={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setFilesOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFilesOver(false)
      }}
      onDrop={(e) => {
        if (!carriesFiles(e)) return
        e.preventDefault()
        setFilesOver(false)
        void dropFiles(e.dataTransfer.files)
      }}
    >
      {clips.map((clip) => (
        <ClipImageWatch key={itemKey(clip)} clip={clip} onChange={onImage} />
      ))}
      <div className="relative flex flex-wrap items-center gap-3">
        <div ref={nameWrap} className="min-w-[12ch] flex-1">
          <Form initialValues={nameInitial} onSubmit={() => {}} keepDirtyOnReinitialize>
            {({ handleSubmit }) => (
              <form
                onSubmit={handleSubmit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    ;(e.target as HTMLElement).blur()
                  }
                }}
              >
                <FormField
                  modelName="PortfolioSection"
                  propertyName="name"
                  seedLocalId={section.seedLocalId}
                  seedUid={section.seedUid}
                  fieldName={`section-name-${key}`}
                  placeholder="Name this section"
                  ariaLabel="Section name"
                  inputClassName="portfolio-section-name"
                />
              </form>
            )}
          </Form>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!open ? (
            <button type="button" className={pill} onClick={() => setAdding(true)}>
              Add work
            </button>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-[30px] items-center justify-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink data-[state=open]:bg-wash data-[state=open]:text-ink"
              aria-label="More for this section"
            >
              <EllipsisVerticalIcon className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-[11.5px] font-bold uppercase tracking-[.06em] text-ink-3">
                Show on your page as
              </DropdownMenuLabel>
              {PORTFOLIO_VIEWS.map((v) => (
                <DropdownMenuItem
                  key={v}
                  role="menuitemradio"
                  aria-checked={view === v}
                  aria-disabled={v === 'gallery' && !galleryOk ? true : undefined}
                  className={cn('justify-between', v === 'gallery' && !galleryOk && 'text-ink-3')}
                  onClick={() => void setView(v)}
                >
                  <span>{portfolioViewLabel(v)}</span>
                  <span aria-hidden>{view === v ? '✓' : ''}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              {index > 0 ? (
                <DropdownMenuItem onClick={() => void moveSection(-1)}>Move left</DropdownMenuItem>
              ) : null}
              {index < sections.length - 1 ? (
                <DropdownMenuItem onClick={() => void moveSection(1)}>Move right</DropdownMenuItem>
              ) : null}
              {sections.length > 1 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuItem disabled={sections.length < 2} onClick={() => void removeSection()}>
                {sections.length < 2 ? 'A portfolio keeps one section' : 'Remove section'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {ideas.length ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className={fact}>Or pick one:</span>
          {ideas.map((idea) => (
            <button key={idea} type="button" className={pill} onClick={() => void setName(idea)}>
              {idea}
            </button>
          ))}
        </div>
      ) : null}

      {!empty ? (
        <p className={cn(fact, 'mt-1.5')}>
          {clips.length} item{clips.length === 1 ? '' : 's'} ·{' '}
          {order === 'manual' ? (
            <>
              Your order ·{' '}
              <button type="button" className={underline} onClick={() => void sortByDate()}>
                Sort by date
              </button>
            </>
          ) : (
            'Newest first'
          )}{' '}
          · Shown as {portfolioViewLabel(view)} on your page
        </p>
      ) : null}

      {galleryWhy ? (
        <p className="mt-2 text-[12.5px] text-ink-2">
          Gallery needs an image on every item.{' '}
          {noImage.length === 1 ? 'One here doesn’t have one' : `${noImage.length} here don’t have one`}:{' '}
          {noImage.map((c, i) => (
            <span key={itemKey(c)}>
              {i > 0 ? ', ' : ''}
              <i>
                <ClipTitle clip={c} />
              </i>
            </span>
          ))}
          . Add an image to each, or move them to another section.
        </p>
      ) : null}

      {notice ? <p className="mt-2 text-[12.5px] text-ink-2">{notice}</p> : null}

      {open ? (
        <AddWork
          key={key}
          section={section}
          sections={sections}
          lede={empty && sections.length === 1}
          canCancel={!empty}
          onDone={() => setAdding(false)}
          onKeepOpen={() => setAdding(true)}
          setNotice={setNotice}
        />
      ) : null}

      <div className="mt-1.5" role="list">
        {motion.rows.map((clip) => {
          const clipKey = itemKey(clip)
          return (
            <Profiler key={clipKey} id="arrivingRow" onRender={onPerfRender}>
              <ArrivingRow
                delayMs={motion.arrivals.get(clipKey)}
                leaving={motion.leaving.has(clipKey)}
                onLeft={() => motion.onLeft(clipKey)}
              >
                <div role="listitem">
                  <PortfolioClipRow
                    clip={clip}
                    selected={!!selected && itemKey(selected.clip) === clipKey}
                    onSelect={() => onSelect(clip)}
                    draggable
                    dragOver={overRow === clipKey}
                    onDragStart={(e) => {
                      dragRef.current = { clip, from: section }
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData(CLIP_DRAG_TYPE, clipKey)
                    }}
                    onDragOver={(e) => {
                      if (!dragRef.current) return
                      e.preventDefault()
                      setOverRow(clipKey)
                    }}
                    onDragLeave={() => setOverRow((k) => (k === clipKey ? null : k))}
                    onDrop={(e) => {
                      e.preventDefault()
                      void dropOnRow(clip)
                    }}
                    onDragEnd={() => {
                      dragRef.current = null
                      setOverRow(null)
                    }}
                  />
                </div>
              </ArrivingRow>
            </Profiler>
          )
        })}
      </div>
      {open && empty && sections.length > 1 ? (
        <p className="mt-2 text-[12.5px] text-ink-2">Or drag items onto this tab from another section.</p>
      ) : null}
    </section>
  )
}

/* ------------------------------------------------------------------ Featured */

const FeaturedPanel: FC<{
  clips: IItem<any>[]
  listedCount: number
  sections: IItem<any>[]
  selected: Selection
  onSelect: (clip: IItem<any>) => void
  onOpenSection: (section: IItem<any>) => void
}> = ({ clips, listedCount, sections, selected, onSelect, onOpenSection }) => {
  const motion = useClipRowMotion(clips, listedCount)
  return (
    <section className="mt-6" aria-label="Featured">
      {/* Featured has no name field: it is the product's slot, not a section (0201). */}
      <h2 className="m-0 py-0.5 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink">Featured</h2>
      <p className={cn(fact, 'mt-1.5')}>
        {clips.length} of {FEATURED_MAX} · Shown larger at the top of your page. Feature items from their sheet.
      </p>
      <div className="mt-1.5" role="list">
        {motion.rows.map((clip) => {
          const home = sectionOf(sections, clip)
          const clipKey = itemKey(clip)
          return (
            <Profiler key={clipKey} id="arrivingRow" onRender={onPerfRender}>
              <ArrivingRow
                delayMs={motion.arrivals.get(clipKey)}
                leaving={motion.leaving.has(clipKey)}
                onLeft={() => motion.onLeft(clipKey)}
              >
                <div role="listitem">
                  <PortfolioClipRow
                    clip={clip}
                    selected={!!selected && itemKey(selected.clip) === clipKey}
                    onSelect={() => onSelect(clip)}
                    right={
                      home ? (
                        <button
                          type="button"
                          className={underline}
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenSection(home)
                          }}
                        >
                          In {sectionLabel(home)}
                        </button>
                      ) : null
                    }
                  />
                </div>
              </ArrivingRow>
            </Profiler>
          )
        })}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ the page body */

/**
 * Portfolio manage under the head (0201): one section at a time behind tabs, shown only when there
 * are two or more things to switch between; one item at a time in the sheet (0202). The page asks
 * for Details, which takes the same sheet (0208).
 */
const PortfolioManage: FC<{
  portfolio: IItem<any>
  details: DetailsOpen
  onCloseDetails: () => void
}> = ({ portfolio, details, onCloseDetails }) => {
  const owned = useIsItemOwned(portfolio)
  const { sections: loadedSections } = usePortfolioSections(portfolio)
  const sections = loadedSections as IItem<any>[]
  const { clips: featuredClips, ids: featuredIds } = useFeaturedClips(portfolio)
  const featured = featuredClips as IItem<any>[]

  const [tab, setTab] = useState<string | null>(null)
  const [selection, setSelection] = useState<Selection>(null)
  const [focusName, setFocusName] = useState<string | null>(null)
  /** A section being created: its tab shows at once, and goes when the section's own tab can. */
  const [newSection, setNewSection] = useState<{ id: string | null } | null>(null)
  const [overTab, setOverTab] = useState<string | null>(null)
  const dragRef = useRef<Drag>(null)

  // Repairs, once per page load: a Work section for a portfolio made before sections existed,
  // and the clip and section drafts that no list names (portfolio-build.md, Phase 2).
  useEffect(() => {
    if (owned !== true) return
    void ensurePortfolioHasSection(portfolio)
    void sweepOrphanedDrafts()
  }, [owned, portfolio])

  const showTabs = sections.length > 1 || featured.length > 0 || !!newSection
  const tabSection = sections.find((s) => tab != null && entryNamesItem(tab, s))
  // The new section's tab is open until its item loads (seconds on a new item); without this the
  // panel fell back to the first section and the click looked like it did nothing.
  const onNewTab =
    !!newSection && (tab === NEW_SECTION_TAB || (!!newSection.id && tab === newSection.id && !tabSection))
  const current =
    onNewTab || (tab === FEATURED_TAB && featured.length > 0) ? null : (tabSection ?? sections[0])
  usePerfTrace('manage.tab', onNewTab ? 'new section' : current ? itemKey(current) : FEATURED_TAB)

  const newSectionLoaded = !!newSection?.id && sections.some((s) => entryNamesItem(newSection.id!, s))
  useEffect(() => {
    if (newSectionLoaded) setNewSection(null)
  }, [newSectionLoaded])

  // A selected clip that left every list (Remove, or another tab) closes its sheet.
  const selectedStillListed =
    !!selection &&
    (sections.some((s) =>
      readRelationList(relationListField(s, 'clips')).some((id) => entryNamesItem(id, selection.clip)),
    ) ||
      featuredIds.some((id) => entryNamesItem(id, selection.clip)))
  useEffect(() => {
    if (selection && !selectedStillListed) setSelection(null)
  }, [selection, selectedStillListed])

  // Opening Details replaces an open item; selecting a row replaces Details (see `select`).
  useEffect(() => {
    if (details) setSelection(null)
  }, [details])

  const content = useMemo<SheetContent | null>(
    () =>
      selection
        ? { kind: 'item', selection }
        : details
          ? { kind: 'details', focus: details === 'open' ? undefined : details }
          : null,
    [selection, details],
  )
  const sheet = useSheetPresence(content)
  const sheetTitleId = useId()
  const sheetOpen = !!content
  useEffect(() => {
    const root = document.documentElement
    if (sheetOpen) root.dataset.itemSheet = 'open'
    else delete root.dataset.itemSheet
    return () => {
      delete root.dataset.itemSheet
    }
  }, [sheetOpen])

  const select = (clip: IItem<any>) => {
    onCloseDetails()
    setSelection((cur) =>
      cur && listEntryId(cur.clip) === listEntryId(clip) ? null : { clip, section: sectionOf(sections, clip) },
    )
  }

  const closeItem = () => setSelection(null)

  const openTab = (key: string) => {
    setTab(key)
    setSelection(null)
  }

  const addSection = async () => {
    if (newSection) return
    setNewSection({ id: null })
    openTab(NEW_SECTION_TAB)
    try {
      const { seedLocalId } = await createPortfolioSection(portfolio, '')
      setNewSection({ id: seedLocalId })
      // Unless another tab was opened meanwhile.
      setTab((t) => (t === NEW_SECTION_TAB ? seedLocalId : t))
      setFocusName(seedLocalId)
    } catch (err) {
      console.warn('New section failed', err)
      setNewSection(null)
      setTab((t) => (t === NEW_SECTION_TAB ? null : t))
      failureToast('Couldn’t add a section.')
    }
  }

  const dropOnTab = async (target: IItem<any>) => {
    const drag = dragRef.current
    dragRef.current = null
    setOverTab(null)
    if (!drag || listEntryId(drag.from) === listEntryId(target)) return
    await moveToSection(drag.from, target, drag.clip, sectionLabel(target))
  }

  if (!sections.length) {
    return owned === false ? null : <p className={cn(fact, 'mt-8')}>Loading sections…</p>
  }

  return (
    <>
      <Profiler id="manage.tabs" onRender={onPerfRender}>
        {showTabs ? (
          <nav
            role="tablist"
            aria-label="Sections"
            className="mt-8 flex items-end gap-0.5 overflow-x-auto border-b border-rule [scrollbar-width:none]"
          >
            {featured.length > 0 ? (
              <TabButton selected={!current} onClick={() => openTab(FEATURED_TAB)}>
                Featured
                <span className="ml-1.5 font-semibold tabular-nums text-ink-3">{featured.length}</span>
              </TabButton>
            ) : null}
            {sections.map((section) => {
              const key = itemKey(section)
              return (
                <SectionTab
                  key={key}
                  section={section}
                  selected={!!current && itemKey(current) === key}
                  over={overTab === key}
                  onSelect={() => openTab(key)}
                  onDragOver={(e) => {
                    if (!dragRef.current || itemKey(dragRef.current.from) === key) return
                    e.preventDefault()
                    setOverTab(key)
                  }}
                  onDragLeave={() => setOverTab((k) => (k === key ? null : k))}
                  onDrop={(e) => {
                    e.preventDefault()
                    void dropOnTab(section)
                  }}
                />
              )
            })}
            {newSection ? (
              <TabButton selected={onNewTab} onClick={() => openTab(newSection.id ?? NEW_SECTION_TAB)}>
                <span className="italic text-ink-3">Untitled</span>
                <span className="ml-1.5 font-semibold tabular-nums text-ink-3">0</span>
              </TabButton>
            ) : null}
            <TabButton muted disabled={!!newSection} onClick={() => void addSection()}>
              + New section
            </TabButton>
          </nav>
        ) : null}
      </Profiler>

      <Profiler id="manage.panel" onRender={onPerfRender}>
        {onNewTab ? (
          <p className={cn(fact, 'mt-6')}>Making the section…</p>
        ) : current ? (
          <SectionPanel
            key={itemKey(current)}
            portfolio={portfolio}
            section={current}
            sections={sections}
            selected={selection}
            onSelect={select}
            onShowSection={(s) => openTab(itemKey(s))}
            focusName={focusName === current.seedLocalId}
            onFocused={() => setFocusName(null)}
            dragRef={dragRef}
          />
        ) : (
          <FeaturedPanel
            clips={featured}
            listedCount={featuredIds.length}
            sections={sections}
            selected={selection}
            onSelect={select}
            onOpenSection={(s) => openTab(itemKey(s))}
          />
        )}
      </Profiler>

      {!showTabs && current && readRelationList(relationListField(current, 'clips')).length > 0 ? (
        <div className="mt-7">
          <button type="button" className={pill} disabled={!!newSection} onClick={() => void addSection()}>
            Add a section
          </button>
        </div>
      ) : null}

      <Profiler id="manage.sheet" onRender={onPerfRender}>
        {sheet.shown ? (
          <ItemSheetFrame
            closing={sheet.closing}
            onClosed={sheet.onClosed}
            onClose={sheet.shown.kind === 'details' ? onCloseDetails : closeItem}
            labelledBy={sheetTitleId}
          >
            {sheet.shown.kind === 'details' ? (
              <PortfolioDetailsSheet
                key="details"
                titleId={sheetTitleId}
                portfolio={portfolio}
                focus={sheet.shown.focus}
                onClose={onCloseDetails}
              />
            ) : (
              <PortfolioItemSheet
                key={itemKey(sheet.shown.selection.clip)}
                titleId={sheetTitleId}
                portfolio={portfolio}
                clip={sheet.shown.selection.clip}
                section={sheet.shown.selection.section}
                sections={sections}
                featuredIds={featuredIds}
                onClose={closeItem}
                onMoved={(to) => {
                  setSelection((cur) => (cur ? { ...cur, section: to } : cur))
                  setTab(itemKey(to))
                }}
              />
            )}
          </ItemSheetFrame>
        ) : null}
      </Profiler>
    </>
  )
}

export default PortfolioManage
