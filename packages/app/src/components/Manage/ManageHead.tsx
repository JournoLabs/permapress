import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react'
import { SeedImage, useItemProperty } from '@seedprotocol/react'
import type { IItemProperty } from '@seedprotocol/sdk'
import { Camera, ImageIcon, Move, Palette, X } from 'lucide-react'
import { IdentityHeader, PortfolioHeader, PublicationHeader } from '@permapress/reader-ui'
import {
  COVER_CENTRE,
  MAX_COVER_SCALE,
  formatCoverFocal,
  isCoverCentre,
  panCoverFocal,
  parseCoverFocal,
  seedAccent,
  type AccentKind,
  type CoverFocal,
  type SeedRef,
  UNNAMED,
} from '@permapress/imprint'
import FormFieldAccent from '~/components/Form/FormFieldAccent'
import FormFieldBannerStyle from '~/components/Form/FormFieldBannerStyle'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { seedImageRetriesGateway } from '~/helpers/image'
import { clearProperty } from '~/helpers/propertySave'
import { failureToast } from '~/helpers/toast'
import { usePropertyWrite } from '~/hooks/usePropertyWrite'
import type { ManageModel } from '~/hooks/useManageLivePage'
import { cn } from '~/lib/utils'

/**
 * The head on manage (0214): the public head itself, drawn from what the fields hold now, with the
 * banner and the mark edited on it. Preview typesets the same specimen (0188).
 */

export type HeadIds = { seedLocalId?: string; seedUid?: string }

/**
 * What a hovered swatch or thumbnail draws until the pointer leaves (0214, 0215), and the cover's
 * point while it is being adjusted (0279).
 */
export type HeadOverrides = { bannerStyle?: string; accent?: string; coverFocal?: string }

type Stored = { bannerStyle: string; accent: string; coverFocal: string }

type Fields = { name: string; text: string; mark: string; fallback: string; markWord: string }

const FIELDS: Record<ManageModel, Fields> = {
  Publication: { name: 'name', text: 'description', mark: 'logo', fallback: UNNAMED.Publication, markWord: 'logo' },
  Identity: { name: 'displayName', text: 'profile', mark: 'avatarImage', fallback: UNNAMED.Identity, markWord: 'portrait' },
  Portfolio: { name: 'name', text: 'description', mark: 'logo', fallback: '', markWord: 'logo' },
}

export const HEAD_KIND: Record<ManageModel, AccentKind> = {
  Publication: 'publication',
  Identity: 'identity',
  Portfolio: 'portfolio',
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024

function stringValue(property: { value?: unknown } | undefined): string {
  return typeof property?.value === 'string' ? property.value : ''
}

/**
 * A local image, which has no public URL until Publish. The header sizes and crops it. One that
 * can't load is left out, so the head draws what it draws without one (0002, 0212).
 */
function useLocalImage(property: IItemProperty<any> | undefined): ReactNode {
  const [failed, setFailed] = useState('')
  const value = stringValue(property)
  if (!property || !value || value === failed) return undefined
  return (
    <SeedImage
      imageProperty={property}
      alt=""
      onError={(e: SyntheticEvent<HTMLImageElement>) => {
        if (!seedImageRetriesGateway(e)) setFailed(value)
      }}
    />
  )
}

/**
 * The record as the public head reads it, from the properties on this device. A draft has no uid,
 * so the specimen carries its local id (`resolveAccent` reads it as one).
 */
export function useHeadSpecimen(model: ManageModel, ids: HeadIds, overrides: HeadOverrides | null = null) {
  const f = FIELDS[model]
  const { property: name, isLoading: nameLoading } = useItemProperty({ propertyName: f.name, ...ids })
  const { property: text } = useItemProperty({ propertyName: f.text, ...ids })
  const { property: slug } = useItemProperty({ propertyName: 'slug', ...ids })
  const { property: mark } = useItemProperty({ propertyName: f.mark, ...ids })
  const { property: cover } = useItemProperty({ propertyName: 'coverImage', ...ids })
  const { property: bannerStyle } = useItemProperty({ propertyName: 'bannerStyle', ...ids })
  const { property: accent } = useItemProperty({ propertyName: 'accent', ...ids })
  const { property: coverFocal } = useItemProperty({ propertyName: 'coverFocal', ...ids })

  const markImage = useLocalImage(mark)
  const coverImage = useLocalImage(cover)

  const stored: Stored = {
    bannerStyle: stringValue(bannerStyle),
    accent: stringValue(accent),
    coverFocal: stringValue(coverFocal),
  }
  const seed: SeedRef = {
    seedUid: ids.seedUid || ids.seedLocalId || '',
    data: {
      // The line holds its height while the name loads, and says nothing yet (0213).
      [f.name]: nameLoading ? ' ' : stringValue(name) || f.fallback,
      [f.text]: stringValue(text),
      slug: stringValue(slug),
      bannerStyle: overrides?.bannerStyle ?? stored.bannerStyle,
      accent: overrides?.accent ?? stored.accent,
      coverFocal: overrides?.coverFocal ?? stored.coverFocal,
    },
  }
  return {
    seed,
    stored,
    cover: coverImage,
    mark: markImage,
    hasCover: stringValue(cover) !== '',
    hasMark: stringValue(mark) !== '',
    coverProperty: cover,
    markProperty: mark,
  }
}

/** One of the ink chips on the band (0214): never `--press`, never `--seal`. */
const chipClass =
  'inline-flex h-[30px] items-center gap-1.5 rounded-full bg-[rgba(15,20,25,.78)] px-3 text-[12.5px] font-semibold text-white backdrop-blur-[4px] hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-[state=open]:bg-ink'

/** Picks an image, refusing what the form refuses, and writes a `blob:` URL to the property. */
function useImagePick(model: ManageModel, ids: HeadIds, propertyName: string, onPicked?: () => void) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { write } = usePropertyWrite({
    modelName: model,
    propertyName,
    seedLocalId: ids.seedLocalId ?? '',
    seedUid: ids.seedUid,
  })
  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      if (!file.type.startsWith('image/')) return failureToast('Choose an image file.')
      if (file.size > MAX_IMAGE_BYTES) return failureToast('This file is larger than 10MB.')
      void write(URL.createObjectURL(file)).then(onPicked)
    },
    [write, onPicked],
  )
  const input = (
    <input ref={inputRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={onChange} />
  )
  return { input, open: () => inputRef.current?.click() }
}

/**
 * Remove (0214): clears the property, so the head draws the sealed style or the initial at once and
 * the next Publish attests the removal. A refused one puts the image back and says so.
 */
function useImageRemove(property: IItemProperty<any> | undefined, ids: HeadIds, word: string) {
  return useCallback(() => {
    if (!property) return
    clearProperty(property, ids.seedLocalId).catch((e: unknown) => {
      console.warn(`Couldn’t remove the ${word}`, e)
      failureToast(`Couldn’t remove the ${word}. Nothing changed.`)
    })
  }, [property, ids.seedLocalId, word])
}

/** A menu off a chip: below the band, which crops what's inside it (0214). */
const menuClass = 'min-w-[10rem] rounded-xl border-rule bg-paper p-1 text-ink'

type ToolsProps = {
  model: ManageModel
  ids: HeadIds
  stored: Stored
  /** The colour the band and its thumbnails draw in now. */
  accent: string
  hasCover: boolean
  cover?: IItemProperty<any>
  onPreview: (overrides: HeadOverrides | null) => void
}

type AdjustProps = {
  /** The sealed or saved `coverFocal`, where adjusting starts. */
  stored: string
  onPreview: (overrides: HeadOverrides | null) => void
  write: (value: string) => Promise<void>
  onDone: () => void
}

/** Screen pixels an arrow key moves the photograph; with Shift, four times as far. */
const KEY_STEP = 10
const SCALE_STEP = 0.05

/**
 * Adjust (0072, 0279): the photograph is moved in the band itself, with the mark still on its lower
 * edge. Dragging or the arrow keys move it; the slider, the wheel, or + and − scale it; Reset is the
 * centre at 1. The head draws each change at once through its overrides, and the value is written
 * after a pause. Done or Enter keeps it, Escape puts back the point Adjust opened on.
 */
const CoverAdjust: FC<AdjustProps> = ({ stored, onPreview, write, onDone }) => {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const [before] = useState(() => parseCoverFocal(stored))
  const [focal, setFocalState] = useState(before)
  const focalRef = useRef(focal)
  const pending = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const drag = useRef<{ x: number; y: number } | null>(null)

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const value = pending.current
    pending.current = null
    return value == null ? Promise.resolve() : write(value)
  }, [write])

  const setFocal = useCallback(
    (next: CoverFocal) => {
      focalRef.current = next
      setFocalState(next)
      const value = formatCoverFocal(next)
      onPreview({ coverFocal: value })
      pending.current = value
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void flush(), 400)
    },
    [onPreview, flush],
  )

  const finish = useCallback(() => {
    void flush().finally(onDone)
  }, [flush, onDone])

  /** Escape puts the photograph back where it was when Adjust opened. */
  const cancel = () => {
    if (formatCoverFocal(focalRef.current) !== formatCoverFocal(before)) setFocal(before)
    finish()
  }

  // Leaving the page mid-adjust still saves the last position.
  useEffect(() => () => void flush(), [flush])

  const box = () => {
    const band = surfaceRef.current?.parentElement
    const img = band?.querySelector('img')
    if (!band || !img) return null
    const rect = band.getBoundingClientRect()
    return { width: rect.width, height: rect.height, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight }
  }
  const pan = (dx: number, dy: number) => {
    const b = box()
    if (b) setFocal(panCoverFocal(focalRef.current, dx, dy, b))
  }
  const scaleBy = (delta: number) => {
    const scale = Math.min(MAX_COVER_SCALE, Math.max(1, focalRef.current.scale + delta))
    setFocal({ ...focalRef.current, scale })
  }

  // React's wheel listener is passive, so the page would scroll as well.
  useEffect(() => {
    const el = surfaceRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      scaleBy(-e.deltaY * 0.002)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  useEffect(() => surfaceRef.current?.focus({ preventScroll: true }), [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? KEY_STEP * 4 : KEY_STEP
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (moves[e.key]) pan(...moves[e.key])
    else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') scaleBy(SCALE_STEP)
    else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') scaleBy(-SCALE_STEP)
    else if (e.key === 'Enter') finish()
    else if (e.key === 'Escape') cancel()
    else return
    e.preventDefault()
  }

  return (
    <>
      <div
        ref={surfaceRef}
        tabIndex={0}
        aria-label="Photo position. Arrow keys move it, plus and minus scale it, Enter keeps it, Escape puts it back."
        className="absolute inset-0 z-[1] cursor-grab touch-none shadow-[inset_0_0_0_2px_var(--ink)] outline-none active:cursor-grabbing focus-visible:shadow-[inset_0_0_0_3px_var(--ink)]"
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const dx = e.clientX - drag.current.x
          const dy = e.clientY - drag.current.y
          drag.current = { x: e.clientX, y: e.clientY }
          pan(dx, dy)
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <span className={cn(chipClass, 'pointer-events-none absolute top-3 left-3 z-[2]')}>
        <Move className="size-3.5" aria-hidden />
        Drag, or use the arrow keys
      </span>
      <div className="absolute right-3 bottom-3 z-[2] flex gap-2">
        <label className={cn(chipClass, 'gap-2')}>
          <span className="max-sm:sr-only">Scale</span>
          <input
            type="range"
            min={1}
            max={MAX_COVER_SCALE}
            step={0.01}
            value={focal.scale}
            onChange={(e) => setFocal({ ...focalRef.current, scale: Number(e.target.value) })}
            className="w-20 accent-white"
          />
        </label>
        <button
          type="button"
          className={cn(chipClass, 'disabled:opacity-60')}
          disabled={isCoverCentre(focal)}
          onClick={() => setFocal(COVER_CENTRE)}
        >
          Reset
        </button>
        <button type="button" className={chipClass} onClick={finish}>
          Done
        </button>
      </div>
    </>
  )
}

/**
 * The band's chips (0214): Style (Colour with a photograph), Add or Change photo, Adjust and Remove.
 * At the phone setting Change photo, Adjust and Remove fold into one Photo chip, which would
 * otherwise run into the mark. The popover and the menu open below the band, so the band stays in
 * view. Adjust replaces the chips with its own until Done (0279).
 */
const BandTools: FC<ToolsProps> = ({ model, ids, stored, accent, hasCover, cover, onPreview }) => {
  const kind = HEAD_KIND[model]
  const writeIds = { modelName: model, seedLocalId: ids.seedLocalId ?? '', seedUid: ids.seedUid }
  const focal = usePropertyWrite({
    ...writeIds,
    propertyName: 'coverFocal',
    onRefused: () => {
      onPreview(null)
      failureToast('Couldn’t save the photograph’s position. Nothing changed.')
    },
  })
  // A new photograph starts at the centre: the old point was a part of the old one.
  const { write: writeFocal } = focal
  const resetFocal = useCallback(() => {
    if (stored.coverFocal && !isCoverCentre(parseCoverFocal(stored.coverFocal))) {
      void writeFocal(formatCoverFocal(COVER_CENTRE))
    }
  }, [stored.coverFocal, writeFocal])
  const photo = useImagePick(model, ids, 'coverImage', resetFocal)
  const remove = useImageRemove(cover, ids, 'photo')
  const style = usePropertyWrite({ ...writeIds, propertyName: 'bannerStyle' })
  const colour = usePropertyWrite({ ...writeIds, propertyName: 'accent' })
  const [open, setOpen] = useState(false)
  const [adjusting, setAdjusting] = useState(false)
  const toolsRef = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  const stopAdjusting = useCallback(() => {
    refocus.current = true
    setAdjusting(false)
  }, [])
  // After Done, focus goes back to Adjust, or to Photo where Adjust is folded into it.
  useEffect(() => {
    if (adjusting || !refocus.current) return
    refocus.current = false
    const chips = toolsRef.current?.querySelectorAll<HTMLElement>('[data-adjust]')
    ;[...(chips ?? [])].find((el) => el.offsetParent !== null)?.focus()
  }, [adjusting])

  if (adjusting && hasCover) {
    return <CoverAdjust stored={stored.coverFocal} onPreview={onPreview} write={writeFocal} onDone={stopAdjusting} />
  }

  return (
    <div ref={toolsRef} className="absolute right-3 bottom-3 z-[2] flex gap-2">
      {photo.input}
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) onPreview(null)
        }}
      >
        <PopoverTrigger className={chipClass}>
          {hasCover ? <Palette className="size-3.5" aria-hidden /> : <StyleIcon />}
          {hasCover ? 'Colour' : 'Style'}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={20}
          className="grid w-[min(440px,calc(100vw-32px))] gap-2.5 rounded-xl border-rule bg-paper p-3 text-ink"
        >
          <p className="m-0 text-[12px] font-semibold text-ink-2">Colour</p>
          <FormFieldAccent
            kind={kind}
            seedUid={ids.seedUid}
            seedLocalId={ids.seedLocalId}
            value={stored.accent || undefined}
            onPick={(value) => void colour.write(value)}
            onPreview={(value) => onPreview(value == null ? null : { accent: value })}
          />
          {colour.saveError ? <p className="m-0 text-[12.5px] text-ink-2" role="alert">{colour.saveError}</p> : null}
          {hasCover ? null : (
            <>
              <hr className="m-0 border-rule" />
              <p className="m-0 text-[12px] font-semibold text-ink-2">Banner style · drawn while there’s no photograph</p>
              <FormFieldBannerStyle
                kind={kind}
                seedUid={ids.seedUid || ids.seedLocalId}
                accent={accent}
                value={stored.bannerStyle || undefined}
                onPick={(value) => void style.write(value)}
                onPreview={(value) => onPreview(value == null ? null : { bannerStyle: value })}
              />
              {style.saveError ? <p className="m-0 text-[12.5px] text-ink-2" role="alert">{style.saveError}</p> : null}
            </>
          )}
        </PopoverContent>
      </Popover>
      {hasCover ? (
        <>
          <button
            type="button"
            data-adjust=""
            className={cn(chipClass, 'hidden sm:inline-flex')}
            onClick={() => setAdjusting(true)}
          >
            <Move className="size-3.5" aria-hidden />
            Adjust
          </button>
          <button type="button" className={cn(chipClass, 'hidden sm:inline-flex')} onClick={photo.open}>
            <ImageIcon className="size-3.5" aria-hidden />
            Change photo
          </button>
          <button type="button" className={cn(chipClass, 'hidden sm:inline-flex')} onClick={remove}>
            <X className="size-3.5" aria-hidden />
            Remove
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger data-adjust="" className={cn(chipClass, 'sm:hidden')}>
              <ImageIcon className="size-3.5" aria-hidden />
              Photo
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={20} className={menuClass}>
              <DropdownMenuItem onSelect={() => setAdjusting(true)}>Adjust photo</DropdownMenuItem>
              <DropdownMenuItem onSelect={photo.open}>Change photo</DropdownMenuItem>
              <DropdownMenuItem onSelect={remove}>Remove photo</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : (
        <button type="button" className={chipClass} onClick={photo.open}>
          <ImageIcon className="size-3.5" aria-hidden />
          Add photo
        </button>
      )}
    </div>
  )
}

const StyleIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-3.5" aria-hidden>
    <rect x="2" y="3" width="12" height="10" rx="2" />
    <path d="M2 9h12M6 3v10" />
  </svg>
)

type MarkToolProps = { model: ManageModel; ids: HeadIds; hasMark: boolean; mark?: IItemProperty<any> }

/**
 * The camera on the mark (0214): Add logo, or portrait. A set image opens a menu with Change and
 * Remove.
 */
const MarkTool: FC<MarkToolProps> = ({ model, ids, hasMark, mark }) => {
  const f = FIELDS[model]
  const pick = useImagePick(model, ids, f.mark)
  const remove = useImageRemove(mark, ids, f.markWord)
  const className = cn(
    'absolute z-[3] grid size-7 place-items-center rounded-full border-2 border-paper bg-[rgba(15,20,25,.78)] text-white hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink data-[state=open]:bg-ink',
    model === 'Identity' ? 'right-0.5 bottom-0.5' : '-right-1.5 -bottom-1.5',
  )
  const camera = <Camera className="size-3.5" aria-hidden />
  return (
    <>
      {pick.input}
      {hasMark ? (
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`Change ${f.markWord}`} className={className}>
            {camera}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className={menuClass}>
            <DropdownMenuItem onSelect={pick.open}>Change</DropdownMenuItem>
            <DropdownMenuItem onSelect={remove}>Remove</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <button type="button" onClick={pick.open} aria-label={`Add ${f.markWord}`} className={className}>
          {camera}
        </button>
      )}
    </>
  )
}

/** Focuses a form field by id: the head's name and description go to theirs (0214). */
export function focusField(id: string): void {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ block: 'center' })
  ;(el as HTMLInputElement).focus({ preventScroll: true })
}

type ManageHeadProps = {
  model: ManageModel
  ids: HeadIds
  /** The live page's address (0182), never from unsaved fields. Publications print it in the facts. */
  address?: string
  /** A version is attested and nothing was edited since: the head is the record, so it is sealed. */
  sealed: boolean
  /** Preview, the estimate, Publish, More (and Details on a portfolio). */
  actions: ReactNode
  /** The manage fact (0188), under the head's facts. */
  fact?: ReactNode
  /** Publish errors and refusals, under the fact (0213). */
  notices?: ReactNode
  /** Selecting the name or the description in the head goes to its field (0214). */
  onSelectText?: (field: 'name' | 'text') => void
}

/** The public head on manage, with its band and mark tools (0214). */
export const ManageHead: FC<ManageHeadProps> = ({
  model,
  ids,
  address,
  sealed,
  actions,
  fact,
  notices,
  onSelectText,
}) => {
  const [overrides, setOverrides] = useState<HeadOverrides | null>(null)
  const head = useHeadSpecimen(model, ids, overrides)
  // Adjust draws its point as an override until the saved value catches up (0279).
  const savedFocal = head.stored.coverFocal
  useEffect(() => {
    if (overrides?.coverFocal == null || overrides.coverFocal !== savedFocal) return
    setOverrides((prev) => {
      if (!prev) return prev
      const { coverFocal: _, ...rest } = prev
      return Object.keys(rest).length ? rest : null
    })
  }, [overrides, savedFocal])
  // Thumbnails draw in the colour picked now, not the one hovered.
  const accentNow = seedAccent(HEAD_KIND[model], {
    ...head.seed,
    data: { ...head.seed.data, accent: head.stored.accent },
  })

  const bandTools = (
    <BandTools
      model={model}
      ids={ids}
      stored={head.stored}
      accent={accentNow}
      hasCover={head.hasCover}
      cover={head.coverProperty}
      onPreview={setOverrides}
    />
  )
  const markTool = <MarkTool model={model} ids={ids} hasMark={head.hasMark} mark={head.markProperty} />
  const slots = { specimen: !sealed, bandTools, markTool, actions }

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onSelectText) return
    const target = e.target as HTMLElement
    if (target.closest('button, a, input, [role="dialog"], [role="menu"]')) return
    if (target.closest('h1')) onSelectText('name')
    else if (target.closest('p')) onSelectText('text')
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        onSelectText &&
          '[&_h1]:cursor-text [&_h1:hover]:underline [&_h1:hover]:decoration-[var(--field)] [&_h1:hover]:underline-offset-[6px] [&_section_p]:cursor-text [&_section_p:hover]:underline [&_section_p:hover]:decoration-[var(--field)] [&_section_p:hover]:underline-offset-4',
      )}
    >
      {model === 'Publication' ? (
        <PublicationHeader publication={head.seed} address={address} cover={head.cover} mark={head.mark} {...slots} />
      ) : model === 'Identity' ? (
        <IdentityHeader identity={head.seed} cover={head.cover} avatar={head.mark} {...slots} />
      ) : (
        <PortfolioHeader portfolio={head.seed} cover={head.cover} mark={head.mark} {...slots} />
      )}
      <div
        className={cn(
          'mx-auto px-5 sm:px-8',
          model === 'Portfolio' ? 'max-w-[960px] pt-1' : 'max-w-[720px] -mt-3',
        )}
      >
        {fact}
        {notices ? <div className="mt-3 flex flex-col gap-2">{notices}</div> : null}
      </div>
    </div>
  )
}

export default ManageHead
