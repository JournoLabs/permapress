import { FC, Profiler, ReactNode } from 'react'
import { SeedImage, useItemProperty } from '@seedprotocol/react'
import type { IItem, IItemProperty } from '@seedprotocol/sdk'
import { UNNAMED, formatClipDate, initials, portfolioHost } from '@permapress/imprint'
import {
  clipFactsLine,
  clipStateFact,
  fetchOutcomeFact,
  isFetchOutcome,
  portfolioClipFromFields,
} from '~/helpers/portfolioWork'
import { STEP_WORDS } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { useAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRuns'
import { usePinnedPost } from '~/hooks/usePinnedPosts'
import { cn } from '~/lib/utils'
import { onPerfRender, usePerfWhy } from '~/helpers/perfProfile'

type ClipRef = Pick<IItem<any>, 'seedLocalId' | 'seedUid'>

function useProperty(clip: ClipRef, propertyName: string) {
  return useItemProperty({
    seedLocalId: clip.seedLocalId || undefined,
    seedUid: clip.seedUid,
    propertyName,
  }).property
}

export function useClipText(clip: ClipRef, propertyName: string): string {
  const value = useProperty(clip, propertyName)?.value
  return typeof value === 'string' ? value : ''
}

/**
 * A clip's stored fields, its image and file properties, and the post version it pins, read as they
 * change. The row, the sheet and Preview's card read through here.
 */
export function useClipFields(clip: ClipRef) {
  const url = useClipText(clip, 'url')
  const title = useClipText(clip, 'title')
  const kind = useClipText(clip, 'kind')
  const outlet = useClipText(clip, 'outlet')
  const role = useClipText(clip, 'role')
  const note = useClipText(clip, 'note')
  const datePublished = useClipText(clip, 'datePublished')
  const copy = useClipText(clip, 'copy')
  const savedAt = useClipText(clip, 'savedAt')
  const postRef = useClipText(clip, 'post')
  const postVersion = useClipText(clip, 'postVersion')
  const duration = useClipText(clip, 'duration')
  const width = useClipText(clip, 'width')
  const height = useClipText(clip, 'height')
  const pages = useClipText(clip, 'pages')
  // A PermaPress post prints the pinned version's words, as the card does (0198, 0205).
  const pinned = usePinnedPost(kind === 'post' ? postRef : '', postVersion, clip)
  const imageProperty = useProperty(clip, 'image')
  const fileProperty = useProperty(clip, 'file')
  const hasImage = imageProperty?.value != null && String(imageProperty.value) !== ''
  const hasFile = fileProperty?.value != null && fileProperty.value !== ''
  return {
    url,
    title,
    kind,
    outlet,
    role,
    note,
    datePublished,
    copy,
    savedAt,
    postRef,
    postVersion,
    duration,
    width,
    height,
    pages,
    pinned,
    imageProperty,
    fileProperty,
    hasImage,
    hasFile,
  }
}

/**
 * A clip's name: its title, else a post's pinned title, else its source. A post's words are read a
 * moment after the row mounts; until then its title is blank rather than the network's name. A pin
 * the device can't read (an Unpublished version) has none.
 */
function clipTitle(
  title: string,
  isPost: boolean,
  pinned: { words?: { title?: string } | null; loading?: boolean },
  source: string,
): string {
  if (isPost) return title || pinned.words?.title || (pinned.loading ? '' : UNNAMED.Post)
  return title || source || 'Untitled'
}

/** What a row and the sheet print about a clip, read from its properties as they change. */
export function useClipFacts(clip: ClipRef) {
  const {
    url,
    title,
    kind,
    outlet,
    role,
    note,
    datePublished,
    copy,
    savedAt,
    postRef,
    postVersion,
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
  const file = typeof fileProperty?.value === 'string' ? fileProperty.value : ''
  const run = useAddWorkRun(clip.seedLocalId || undefined)
  // Rows, the tab titles and the sheet all read through here; `(none)` means a property hook
  // re-rendered with the same values.
  usePerfWhy(
    'clipFacts',
    {
      url,
      title,
      kind,
      outlet,
      role,
      note,
      datePublished,
      copy,
      savedAt,
      file,
      postRef,
      postVersion,
      duration,
      width,
      height,
      pages,
      pinnedNumber: pinned.number,
      pinnedWords: pinned.words,
      imageProperty,
      imageValue: imageProperty?.value,
      run,
    },
    clip.seedLocalId || clip.seedUid,
  )
  const state = clipStateFact({
    url,
    kind,
    copy,
    savedAt,
    file,
    image: hasImage ? 'image' : '',
    post: kind === 'post' ? postRef : '',
    postVersionNumber: pinned.number,
    formatDate: formatClipDate,
  })
  const isPost = kind === 'post' && postRef !== ''
  const source = isPost ? 'PermaPress' : outlet || portfolioHost(url)
  // The card's facts for the kind (0198, 0210), so the row prints what readers will see. A post
  // is named PermaPress once its pinned words are read, as Preview's card does.
  const facts = clipFactsLine(
    portfolioClipFromFields(
      clip.seedLocalId || clip.seedUid || '',
      {
        kind,
        url,
        title,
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
        hasFile,
        hasImage,
      },
      kind === 'post' && pinned.seedUid && pinned.words
        ? { title: pinned.words.title, summary: pinned.words.summary, href: '' }
        : null,
    ),
  )
  return {
    url,
    // A post's words are read a moment after the row mounts; until then its title is blank
    // rather than the network's name. A pin the device can't read (an Unpublished version) has none.
    title: clipTitle(title, isPost, pinned, source),
    kind: kind || 'page',
    note,
    source,
    facts,
    hasImage,
    imageProperty: hasImage ? (imageProperty ?? null) : null,
    copy,
    savedAt,
    /** Whether a file is kept. Its `value` is the file's contents in SDK 0.7.4, so it isn't passed on. */
    file: file !== '',
    /** The post a `post` clip pins, as this device holds it (0205). */
    post: isPost ? { ref: postRef, versionUid: postVersion, ...pinned } : null,
    state,
    /** This page load's Add work run: its step while going, how it ended once done (0197). */
    run,
    /** The row's fact: the run's step, else a fetch that kept nothing, else the state. */
    fact:
      run && run.step !== 'done'
        ? STEP_WORDS[run.step]
        : run && isFetchOutcome(run.result) && (state === 'Link only' || state === '')
          ? fetchOutcomeFact(run.result)
          : isPost && pinned.loading
          ? ''
          : state,
  }
}

/**
 * A clip's name as its row prints it, reading only what the name needs: the Gallery refusal names
 * clips this way without the row's other subscriptions.
 */
export const ClipTitle: FC<{ clip: ClipRef }> = ({ clip }) => {
  const title = useClipText(clip, 'title')
  const kind = useClipText(clip, 'kind')
  const postRef = useClipText(clip, 'post')
  const postVersion = useClipText(clip, 'postVersion')
  const outlet = useClipText(clip, 'outlet')
  const url = useClipText(clip, 'url')
  const pinned = usePinnedPost(kind === 'post' ? postRef : '', postVersion, clip)
  const isPost = kind === 'post' && postRef !== ''
  return <>{clipTitle(title, isPost, pinned, isPost ? 'PermaPress' : outlet || portfolioHost(url))}</>
}

/** The facts line: the kind as a word in ink-2 (principle 58), then the kind's facts (0198). */
export const ClipFactsLine: FC<{ facts: string[] }> = ({ facts }) => (
  <div className="text-[12.5px] text-ink-3">
    {facts.map((fact, i) => (
      <span key={i}>
        {i > 0 && <span aria-hidden> · </span>}
        {i === 0 ? <b className="font-semibold text-ink-2">{fact}</b> : fact}
      </span>
    ))}
  </div>
)

/**
 * The locked slot (principle 02, 0002): the clip's own image, else the outlet's initials, or a
 * dropped file's title's, as the card draws it. Never a generated pattern.
 */
export const ClipSlot: FC<{
  imageProperty: IItemProperty<any> | null
  source: string
  size?: number
  className?: string
}> = ({ imageProperty, source, size = 56, className }) => {
  const radius = size >= 56 ? 12 : Math.round(size / 4)
  if (imageProperty) {
    return (
      <Profiler id="seedImage" onRender={onPerfRender}>
        <SeedImage
          imageProperty={imageProperty}
          alt=""
          width={size}
          height={size}
          className={cn('shrink-0 object-cover', className)}
          style={{ width: size, height: size, borderRadius: radius }}
        />
      </Profiler>
    )
  }
  const letters = initials(source.replace(/[.&-]+/g, ' ')) || '?'
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center border border-rule bg-wash font-bold text-ink-2',
        className,
      )}
      style={{ width: size, height: size, borderRadius: radius, fontSize: Math.round(size / 4) }}
    >
      {letters}
    </span>
  )
}

type Props = {
  clip: IItem<any>
  selected: boolean
  onSelect: () => void
  /** Shown in place of the state fact (Featured names the clip's section). */
  right?: ReactNode
  draggable?: boolean
  dragOver?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDragLeave?: () => void
  onDrop?: (e: React.DragEvent) => void
  onDragEnd?: () => void
}

/**
 * One clip as a row (0202): slot, facts, title, note, and one state fact. Rows carry no controls;
 * selecting one opens its sheet. Enter or Space selects.
 */
const PortfolioClipRow: FC<Props> = ({
  clip,
  selected,
  onSelect,
  right,
  draggable,
  dragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}) => {
  const facts = useClipFacts(clip)
  usePerfWhy(
    'clipRow',
    { clip, selected, onSelect, right, draggable, dragOver, onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd },
    clip.seedLocalId || clip.seedUid,
  )
  return (
    <Profiler id="clipRow" onRender={onPerfRender}>
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        draggable={draggable}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelect()
          }
        }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onDragEnd={onDragEnd}
        className={cn(
          'group relative grid cursor-pointer items-start gap-3 border-b border-rule py-3 pr-2 hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
          draggable ? 'grid-cols-[16px_56px_minmax(0,1fr)_auto]' : 'grid-cols-[56px_minmax(0,1fr)_auto]',
          selected && 'bg-wash shadow-[inset_2px_0_0_var(--ink)]',
          dragOver && 'shadow-[inset_0_2px_0_var(--ink)]',
        )}
      >
        {draggable && (
          <span
            aria-hidden
            className="cursor-grab select-none pt-[18px] pl-1 text-[12px] leading-none text-field group-hover:text-ink-3"
          >
            ⋮⋮
          </span>
        )}
        <ClipSlot imageProperty={facts.imageProperty} source={facts.source || facts.title} />
        <div className="min-w-0">
          <ClipFactsLine facts={facts.facts} />
          <div className="mt-0.5 font-bold leading-[1.3] tracking-[-0.01em] text-ink">{facts.title}</div>
          {facts.note ? <div className="mt-0.5 text-[13.5px] text-ink-2">{facts.note}</div> : null}
        </div>
        <div className="whitespace-nowrap text-[12.5px] text-ink-3" aria-live="polite">
          {right ?? facts.fact}
        </div>
      </div>
    </Profiler>
  )
}

export default PortfolioClipRow
