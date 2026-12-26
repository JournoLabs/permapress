import { FC, ReactNode, useEffect, useRef, useState } from 'react'
import type { IItemProperty } from '@seedprotocol/sdk'
import { PLATFORMS, platformForUrl, portfolioHost, type Platform } from '@permapress/imprint'
import { ClipSlot } from '~/components/Portfolio/PortfolioClipRow'
import { buttonVariants } from '~/components/ui/button'
import type { PortfolioImageCandidate, PortfolioImagesResponse } from '~/helpers/portfolioApi'
import { ICON_EDGE, loadPlatformMarks, renderMarkPng } from '~/helpers/platformIcons'
import { clearProperty } from '~/helpers/propertySave'
import { attempt, failureToast } from '~/helpers/toast'
import { cn } from '~/lib/utils'
import { probeChoiceIndex, readPickedImage } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { addWorkDeps, fetchImageCandidates } from '~/services/addPortfolioWork/addWorkDeps'

const pill = buttonVariants({ variant: 'outline', size: 'chip' })
const done = buttonVariants({ variant: 'default', size: 'chip' })

type Tile = { candidate: PortfolioImageCandidate; blob: Blob; src: string; digest: string }

/** A platform's own black mark (0318): the clip's platform's, or one picked under *Choose an icon*. */
type IconTile = { name: string; label: string; blob: Blob; src: string; digest: string }

type Found = {
  state: PortfolioImagesResponse['state']
  skipped: number
  tiles: Tile[]
  /** The tile holding the clip's image now, by its bytes; -1 when none does. */
  current: number
  probe: number
  /** The bytes of the clip's image now, to mark an icon tile that holds it. */
  digest: string | null
}

/**
 * `c<index>` for a candidate; `i<index>` for an icon; `current` for the clip's image when no tile
 * holds it; `none`.
 */
type Choice = string

const SOURCE_WORDS: Record<PortfolioImageCandidate['source'], string> = {
  'og:image': 'og:image',
  'twitter:image': 'twitter:image',
  'json-ld': 'JSON-LD',
  manifest: 'manifest',
  'apple-touch-icon': 'apple-touch-icon',
  'fluid-icon': 'fluid-icon',
  body: '',
  'home-page': '',
}

function tileLabel(c: PortfolioImageCandidate): string {
  if (c.source === 'home-page') return 'From the home page'
  if (c.icon) return 'Site icon'
  if (c.source === 'body') return 'Image in the page'
  return 'Preview image'
}

/** Source and size, as the strip prints them: *fluid-icon · 512 × 512*. */
export function tileDetail(c: PortfolioImageCandidate, host: string): string {
  const where = c.source === 'home-page' ? host : SOURCE_WORDS[c.source]
  return [where, `${c.width} × ${c.height}`].filter(Boolean).join(' · ')
}

/** The sentences under the strip: where the images came from, or why there are none, and what was skipped. */
export function stripNotes(
  found: Pick<Found, 'state' | 'skipped' | 'tiles'>,
  host: string,
  /** Whether the strip offers a platform icon, so there is still something to choose. */
  icon = false,
): string[] {
  const notes: string[] = []
  if (found.state === 'gone') {
    notes.push(icon ? 'This page is gone, so it offers no images of its own.' : 'This page is gone, so there’s nothing to choose.')
  } else if (found.state === 'unreadable') {
    notes.push(icon ? `Couldn’t read ${host}, so it offers no images of its own.` : `Couldn’t read ${host}, so there’s nothing to choose.`)
  } else if (!found.tiles.length) notes.push(icon ? `${host} offered no images of its own.` : `${host} offered no images to choose from.`)
  else if (found.tiles.some((t) => t.candidate.source === 'home-page')) {
    notes.push(`This page has no images of its own, so these are from ${host}’s home page.`)
  }
  if (found.skipped) {
    notes.push(found.skipped === 1 ? 'One smaller image skipped.' : `${found.skipped} smaller images skipped.`)
  }
  return notes
}

async function sha256(blob: Blob): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The bytes of the clip's image now. SDK 0.7.5 holds it as a `blob:` URL; anything else isn't compared. */
async function currentDigest(value: unknown): Promise<string | null> {
  if (typeof value !== 'string' || !/^(blob:|data:)/.test(value)) return null
  try {
    return await sha256(await (await fetch(value)).blob())
  } catch {
    return null
  }
}

async function find(url: string, kind: string, imageValue: unknown): Promise<Found | null> {
  const found = await fetchImageCandidates(url)
  if (!found) return null
  const fetched = await Promise.all(
    found.candidates.map(async (candidate) => {
      try {
        const blob = await addWorkDeps.fetchMedia(candidate.imageUrl)
        return { candidate, blob, src: URL.createObjectURL(blob), digest: await sha256(blob) }
      } catch {
        // A candidate whose bytes expired or failed isn't offered.
        return null
      }
    }),
  )
  const tiles = fetched.filter((t): t is Tile => t !== null)
  const digest = await currentDigest(imageValue)
  return {
    state: found.state,
    skipped: found.skipped,
    tiles,
    current: digest ? tiles.findIndex((t) => t.digest === digest) : -1,
    probe: probeChoiceIndex(
      tiles.map((t) => t.candidate),
      kind,
    ),
    digest,
  }
}

async function iconTile(platform: Platform, src: string): Promise<IconTile> {
  const blob = await renderMarkPng(src)
  return { name: platform.name, label: platform.name, blob, src: URL.createObjectURL(blob), digest: await sha256(blob) }
}

/** The platforms' marks and the clip's platform tile, or none when the marks can't load. */
async function findIcons(url: string): Promise<{ marks: Record<string, string>; platform: IconTile | null }> {
  try {
    const marks = await loadPlatformMarks()
    const platform = platformForUrl(url)
    const src = platform ? marks[platform.mark] : undefined
    return { marks, platform: platform && src ? await iconTile(platform, src) : null }
  } catch {
    // The page's own images are still offered.
    return { marks: {}, platform: null }
  }
}

const TileButton: FC<{
  pressed: boolean
  onPress: () => void
  label: string
  detail: string
  children: ReactNode
}> = ({ pressed, onPress, label, detail, children }) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={onPress}
    className="group grid content-start gap-1.25 rounded-[12px] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
  >
    {/* Selection is ink: blue is only the record (principle 1, 0100). */}
    <span
      className={cn(
        'grid aspect-square w-full place-items-center overflow-hidden rounded-[12px] border border-rule bg-wash',
        pressed && 'outline-2 outline-offset-2 outline-ink',
      )}
    >
      {children}
    </span>
    <span className="text-[12.5px] font-semibold leading-tight text-ink">{label}</span>
    {detail ? <span className="text-[11.5px] leading-snug text-ink-3">{detail}</span> : null}
  </button>
)

type Props = {
  clipId: string
  url: string
  kind: string
  /** The clip's image property while it holds one. */
  imageProperty: IItemProperty<any> | null
  /** Whose initials *No image* draws. */
  source: string
  /** The Image field's file input, which *Upload your own* opens. */
  uploadInputId: string
  /** After *No image* has removed the clip's image. */
  onImageRemoved?: () => void
}

/**
 * *Change image* (0266): the images the clip's page offers, fetched only when pressed, with the
 * current one marked. *Done* writes the pick through the add run's write; nothing is kept of the
 * others.
 */
const ClipImagePicker: FC<Props> = ({ clipId, url, kind, imageProperty, source, uploadInputId, onImageRemoved }) => {
  const [phase, setPhase] = useState<'closed' | 'finding' | 'open'>('closed')
  const [found, setFound] = useState<Found | null>(null)
  const [choice, setChoice] = useState<Choice>('none')
  const [saving, setSaving] = useState(false)
  const [icons, setIcons] = useState<IconTile[]>([])
  const [marks, setMarks] = useState<Record<string, string>>({})
  const tilesRef = useRef<Tile[]>([])
  const iconsRef = useRef<IconTile[]>([])
  /** The platform icon found when the strip opened, which is the clip's image if `initial` says so. */
  const platformRef = useRef<IconTile | null>(null)
  const host = portfolioHost(url)

  const release = () => {
    for (const t of tilesRef.current) URL.revokeObjectURL(t.src)
    for (const t of iconsRef.current) URL.revokeObjectURL(t.src)
    tilesRef.current = []
    iconsRef.current = []
  }
  useEffect(() => release, [])

  const initial = (f: Found): Choice => {
    if (f.current >= 0) return `c${f.current}`
    if (f.digest && platformRef.current?.digest === f.digest) return 'i0'
    return imageProperty ? 'current' : 'none'
  }

  const close = () => {
    release()
    setFound(null)
    setIcons([])
    platformRef.current = null
    setPhase('closed')
  }

  const open = async () => {
    setPhase('finding')
    const [next, foundIcons] = await Promise.all([
      attempt('Change image', `Couldn’t look for images on ${host}. Nothing changed.`, () =>
        find(url, kind, imageProperty?.value),
      ),
      findIcons(url),
    ])
    const firstIcons = foundIcons.platform ? [foundIcons.platform] : []
    if (!next) {
      for (const t of firstIcons) URL.revokeObjectURL(t.src)
      if (next === null) failureToast('Sign in to look for images. Nothing changed.')
      setPhase('closed')
      return
    }
    tilesRef.current = next.tiles
    iconsRef.current = firstIcons
    platformRef.current = foundIcons.platform
    setMarks(foundIcons.marks)
    setIcons(firstIcons)
    setFound(next)
    setChoice(initial(next))
    setPhase('open')
  }

  /** *Choose an icon*: the mark joins the strip, after the clip's platform icon, and is picked. */
  const chooseIcon = async (platform: Platform) => {
    const at = icons.findIndex((t) => t.name === platform.name)
    if (at >= 0) {
      setChoice(`i${at}`)
      return
    }
    const src = marks[platform.mark]
    if (!src) return
    const tile = await attempt('Change image', 'Couldn’t draw that icon. Nothing changed.', () => iconTile(platform, src))
    if (!tile) return
    iconsRef.current = [...iconsRef.current, tile]
    setIcons(iconsRef.current)
    setChoice(`i${iconsRef.current.length - 1}`)
  }

  const finish = async () => {
    if (!found || choice === initial(found)) {
      close()
      return
    }
    setSaving(true)
    const tile = choice.startsWith('c') ? found.tiles[Number(choice.slice(1))] : undefined
    const icon = choice.startsWith('i') ? icons[Number(choice.slice(1))] : undefined
    // An icon is kept square at its edge, so the card contains it (0210, 0318).
    const picked = tile ?? (icon ? { candidate: { icon: true, width: ICON_EDGE }, blob: icon.blob } : null)
    let removed = false
    const saved = await attempt('Change image', 'Couldn’t change the image. Nothing changed.', async () => {
      if (!picked && imageProperty) {
        await clearProperty(imageProperty, clipId)
        removed = true
      }
      await addWorkDeps.write(clipId, await readPickedImage(picked, kind))
      return true
    })
    setSaving(false)
    if (removed) onImageRemoved?.()
    if (saved) close()
  }

  if (phase === 'closed') {
    return (
      <div>
        <button type="button" className={pill} onClick={() => void open()}>
          Change image
        </button>
      </div>
    )
  }
  if (phase === 'finding' || !found) {
    return (
      <p className="m-0 text-[12.5px] text-ink-3" aria-live="polite">
        Looking for images on {host}…
      </p>
    )
  }

  const currentIcon = found.digest ? icons.findIndex((t) => t.digest === found.digest) : -1
  // Every other platform whose mark we hold; the strip's own are already there to press.
  const others = PLATFORMS.filter((p) => marks[p.mark] && !icons.some((t) => t.name === p.name))

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3" role="group" aria-label="Images to choose from">
        {/* Platform icons come first, even when the page couldn't be read (0318). */}
        {icons.map((t, i) => (
          <TileButton
            key={t.src}
            pressed={choice === `i${i}`}
            onPress={() => setChoice(`i${i}`)}
            label={t.label}
            detail={['Platform icon', i === currentIcon ? 'current' : ''].filter(Boolean).join(' · ')}
          >
            <img src={t.src} alt="" className="size-3/4 object-contain" />
          </TileButton>
        ))}
        {found.current < 0 && currentIcon < 0 && imageProperty ? (
          <TileButton
            pressed={choice === 'current'}
            onPress={() => setChoice('current')}
            label="Current image"
            detail="Current"
          >
            <ClipSlot imageProperty={imageProperty} source={source} size={104} className="size-full rounded-none" />
          </TileButton>
        ) : null}
        {found.tiles.map((t, i) => (
          <TileButton
            key={t.src}
            pressed={choice === `c${i}`}
            onPress={() => setChoice(`c${i}`)}
            label={tileLabel(t.candidate)}
            detail={[
              tileDetail(t.candidate, host),
              i === found.current ? 'current' : '',
              i === found.probe ? 'chosen when added' : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            <img
              src={t.src}
              alt=""
              className={t.candidate.icon ? 'size-3/4 object-contain' : 'size-full object-cover'}
            />
          </TileButton>
        ))}
        <TileButton
          pressed={choice === 'none'}
          onPress={() => setChoice('none')}
          label="No image"
          detail={imageProperty ? 'Initials' : 'Initials · current'}
        >
          <ClipSlot imageProperty={null} source={source} size={56} />
        </TileButton>
      </div>
      {stripNotes(found, host, icons.length > 0).map((note) => (
        <p key={note} className="m-0 text-[12.5px] text-ink-3">
          {note}
        </p>
      ))}
      {others.length ? (
        <div className="grid gap-2">
          <p className="m-0 text-[12.5px] font-semibold text-ink">Choose an icon</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Icons to choose from">
            {others.map((p) => (
              <button
                key={p.name}
                type="button"
                title={p.name}
                aria-label={`${p.name} icon`}
                onClick={() => void chooseIcon(p)}
                className="grid size-12 place-items-center rounded-[10px] border border-rule bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <img src={marks[p.mark]} alt="" className="size-6 object-contain" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        {/* The Image field's own upload (0266: *Upload your own* is the existing image upload). */}
        <label htmlFor={uploadInputId} className={cn(pill, 'cursor-pointer')} onClick={close}>
          Upload your own
        </label>
        <button type="button" className={done} disabled={saving} onClick={() => void finish()}>
          Done
        </button>
      </div>
    </div>
  )
}

export default ClipImagePicker
