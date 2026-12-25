import { FC, useMemo } from 'react'
import { Form } from 'react-final-form'
import { Link } from 'react-router'
import { SeedImage } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { PORTFOLIO_KINDS } from '@permapress/imprint'
import FormField from '~/components/Form/FormField'
import { SheetHeader } from '~/components/Page/ItemSheet'
import ClipImagePicker from '~/components/Portfolio/ClipImagePicker'
import { ClipFactsLine, useClipFacts } from '~/components/Portfolio/PortfolioClipRow'
import {
  FEATURED_MAX,
  entryNamesItem,
  listEntryId,
  reorderClip,
  setClipFeatured,
} from '~/helpers/portfolioLists'
import { portfolioStore } from '~/helpers/portfolioStore'
import {
  fetchOutcomeFact,
  fileCapLabel,
  isFetchOutcome,
  pinnedVersionFact,
} from '~/helpers/portfolioWork'
import { moveToSection, removeFromPortfolio } from '~/helpers/createPortfolio'
import { clipImageRemoved } from '~/helpers/portfolioGallery'
import { attempt, failureToast } from '~/helpers/toast'
import { sectionLabel } from '~/components/Portfolio/portfolioSectionLabel'
import { useSectionClips } from '~/hooks/usePortfolio'
import { savedCopyPath, useTakeCopy } from '~/services/addPortfolioWork/useTakeCopy'
import { buttonVariants, underlineActionClass } from '~/components/ui/button'

const underline = `${underlineActionClass} text-[13px]`
const pill = buttonVariants({ variant: 'outline', size: 'chip' })
const blockHeading = 'm-0 text-[12px] font-bold uppercase tracking-[.06em] text-ink-3'

const FILE_FIELDS = {
  page: { accept: 'application/pdf,.pdf', acceptLabel: 'a PDF', emptyLabel: 'Drop a PDF…', label: 'PDF of the page' },
  // A site's copy is a link only until the author drops one (0210).
  site: {
    accept: 'application/pdf,.pdf,image/*',
    acceptLabel: 'a screenshot or a PDF',
    emptyLabel: 'Drop a screenshot or PDF…',
    label: 'Screenshot or PDF of the site',
  },
  document: { accept: 'application/pdf,.pdf', acceptLabel: 'a PDF', emptyLabel: 'Choose a PDF', label: 'PDF' },
  audio: { accept: 'audio/*', acceptLabel: 'an audio file', emptyLabel: 'Choose audio', label: 'Audio' },
} as const

function dateInputValue(raw: string): string {
  const day = raw.trim().slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ''
}

type Props = {
  /** The id of the sheet's title, which labels the frame. */
  titleId: string
  portfolio: IItem<any>
  clip: IItem<any>
  /** The section the clip is listed in, if any. */
  section: IItem<any> | undefined
  sections: IItem<any>[]
  featuredIds: string[]
  onClose: () => void
  /** After the Section field moved the clip. */
  onMoved: (to: IItem<any>) => void
}

/**
 * One portfolio item in a right-hand paper sheet (0202, on 0098's frame). Details are fields on the
 * clip and apply as they are typed. Not a modal: the rows stay usable, and selecting another one
 * replaces the contents. × or Escape closes.
 */
const PortfolioItemSheet: FC<Props> = ({
  titleId,
  portfolio,
  clip,
  section,
  sections,
  featuredIds,
  onClose,
  onMoved,
}) => {
  const facts = useClipFacts(clip)
  const { take: takeCopy, fetching, canFetch } = useTakeCopy(clip.seedLocalId || undefined, facts.url, !!clip.seedUid)
  // The section as the author sees it (date or manual order), for Move up / down.
  const { clips: shown } = useSectionClips(section)
  const clipKey = listEntryId(clip)

  const raw = clip as unknown as Record<string, unknown>
  // Read once: PortfolioManage keys the sheet by the clip's local id, so another clip mounts a new
  // sheet, and while this one is open the fields own their values. Not keyed by `listEntryId`,
  // which turns to the uid when Publish lands and would remount the forms mid-edit.
  const initialValues = useMemo(
    () => ({
      'clip-title': typeof raw.title === 'string' ? raw.title : '',
      'clip-outlet': typeof raw.outlet === 'string' ? raw.outlet : '',
      'clip-datePublished': typeof raw.datePublished === 'string' ? dateInputValue(raw.datePublished) : '',
      'clip-role': typeof raw.role === 'string' ? raw.role : '',
      'clip-kind': typeof raw.kind === 'string' && raw.kind ? raw.kind : 'page',
      'clip-note': typeof raw.note === 'string' ? raw.note : '',
      'clip-image': typeof raw.image === 'string' ? raw.image : '',
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const featured = featuredIds.some((id) => entryNamesItem(id, clip))
  const featuredFull = !featured && featuredIds.length >= FEATURED_MAX
  const index = shown.findIndex((c) => listEntryId(c) === clipKey)

  const move = async (delta: number) => {
    if (!section || index < 0) return
    const to = index + delta
    if (to < 0 || to >= shown.length) return
    await attempt('Move', 'Couldn’t move that. The order didn’t change.', () =>
      reorderClip(portfolioStore, section, shown, clip, to),
    )
  }

  const feature = async (on: boolean) => {
    const result = await attempt('Feature', 'Couldn’t change Featured. Nothing changed.', () =>
      setClipFeatured(portfolioStore, portfolio, clip, on),
    )
    if (result?.ok === false) failureToast(`Featured holds ${FEATURED_MAX}. Remove one first.`)
  }

  const moveTo = async (targetKey: string) => {
    const target = sections.find((s) => listEntryId(s) === targetKey)
    if (!target || !section || listEntryId(target) === listEntryId(section)) return
    if (await moveToSection(section, target, clip, sectionLabel(target))) onMoved(target)
  }

  const imageRemoved = () => {
    if (section) void clipImageRemoved(section)
  }

  const hasCopy = facts.copy.trim() !== '' && facts.savedAt.trim() !== ''
  const fileField =
    facts.kind === 'page' || facts.kind === 'site' || facts.kind === 'document' || facts.kind === 'audio'
      ? FILE_FIELDS[facts.kind]
      : null
  // A page that couldn't be copied: the author gives the title as it ran, and may keep a PDF (0197).
  const noPageCopy = facts.kind === 'page' && !hasCopy
  // A video and a site are links only (0199, 0210); a post pins a version.
  const canTake =
    canFetch && !!facts.url && facts.kind !== 'video' && facts.kind !== 'site' && facts.kind !== 'post'
  // An image clip's image is its file, and a post's is the post's own (0198, 0205).
  const canChangeImage = canFetch && !!facts.url && facts.kind !== 'image' && !facts.post
  const outcome = facts.run?.step === 'done' && !hasCopy && !facts.file ? facts.run.result : undefined
  const copyFact =
    outcome === 'unreadable'
      ? 'Couldn’t read this page. It may be behind a paywall. Give the title as it ran, or keep a PDF of it.'
      : outcome === 'gone'
        ? 'This page is gone. Keep a PDF of it, and that becomes the saved copy.'
        : isFetchOutcome(outcome)
          ? fetchOutcomeFact(outcome)
          : facts.state === 'Link only'
        ? 'Link only. No copy was taken.'
        : facts.state
          ? `${facts.state}.`
          : 'None.'

  const remove = async () => {
    if (await removeFromPortfolio(portfolio, sections, clip)) onClose()
  }

  return (
    <>
      <SheetHeader onClose={onClose}>
        <span className="text-[12.5px] text-ink-3">{section ? `In ${sectionLabel(section)}` : ''}</span>
      </SheetHeader>

      {facts.imageProperty ? (
        <div className="mb-3.5">
          <SeedImage
            imageProperty={facts.imageProperty}
            alt=""
            width={420}
            className="aspect-[3/2] w-full rounded-[16px] object-cover"
          />
        </div>
      ) : null}
      <p id={titleId} className="m-0 mb-1 text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-ink text-balance">
        {facts.title}
      </p>
      <ClipFactsLine facts={facts.facts} />

      <Form initialValues={initialValues} onSubmit={() => {}} keepDirtyOnReinitialize>
        {({ handleSubmit }) => (
          <form onSubmit={handleSubmit} className="mt-3.5 grid gap-3 border-t border-rule py-3.5">
            <h3 className={blockHeading}>Details</h3>
            <FormField
              modelName="PortfolioClip"
              propertyName="title"
              seedLocalId={clip.seedLocalId}
              seedUid={clip.seedUid}
              fieldName="clip-title"
              label={noPageCopy ? 'Title as it ran' : 'Title'}
              placeholder={facts.post?.words?.title || undefined}
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {/* A post's network is PermaPress, and its kind is never detected wrongly (0198). */}
              {facts.post ? null : (
                <FormField
                  modelName="PortfolioClip"
                  propertyName="outlet"
                  seedLocalId={clip.seedLocalId}
                  seedUid={clip.seedUid}
                  fieldName="clip-outlet"
                  label="Outlet"
                  placeholder={facts.source}
                />
              )}
              <FormField
                modelName="PortfolioClip"
                propertyName="datePublished"
                seedLocalId={clip.seedLocalId}
                seedUid={clip.seedUid}
                fieldName="clip-datePublished"
                label="Date published"
                inputType="date"
              />
              <FormField
                modelName="PortfolioClip"
                propertyName="role"
                seedLocalId={clip.seedLocalId}
                seedUid={clip.seedUid}
                fieldName="clip-role"
                label="Your role"
                placeholder="Reporter, photographer, host…"
              />
              {facts.post ? null : (
                <FormField
                  modelName="PortfolioClip"
                  propertyName="kind"
                  seedLocalId={clip.seedLocalId}
                  seedUid={clip.seedUid}
                  fieldName="clip-kind"
                  label="Kind"
                  inputType="select"
                  options={PORTFOLIO_KINDS}
                />
              )}
            </div>
            <FormField
              modelName="PortfolioClip"
              propertyName="note"
              seedLocalId={clip.seedLocalId}
              seedUid={clip.seedUid}
              fieldName="clip-note"
              label="Note"
              placeholder="One line in your words"
            />
            <FormField
              modelName="PortfolioClip"
              propertyName="image"
              seedLocalId={clip.seedLocalId}
              seedUid={clip.seedUid}
              fieldName="clip-image"
              label="Image"
              inputType="imageUpload"
              onImageRemoved={imageRemoved}
              subtext={
                facts.imageProperty
                  ? undefined
                  : facts.post
                    ? 'None. Your page sets the post’s own words in its place.'
                    : 'None. The row shows the outlet’s initials.'
              }
            />
            {canChangeImage && clip.seedLocalId ? (
              <ClipImagePicker
                clipId={clip.seedLocalId}
                url={facts.url}
                kind={facts.kind}
                imageProperty={facts.imageProperty}
                source={facts.source || facts.title}
                uploadInputId="clip-image-file"
                onImageRemoved={imageRemoved}
              />
            ) : null}
          </form>
        )}
      </Form>

      {facts.post ? (
        <div className="grid gap-3 border-t border-rule py-3.5">
          {/* A post needs no saved copy: the clip pins a version (0199, 0205). */}
          <h3 className={blockHeading}>Post</h3>
          {facts.post.loading ? null : (
            <p className="m-0 text-[12.5px] text-ink-3">
              {pinnedVersionFact(facts.post.number)}.{' '}
              {facts.post.number
                ? 'Your page shows this version’s title and summary. No copy is kept.'
                : 'That version isn’t on this device, so its number isn’t shown. No copy is kept.'}
            </p>
          )}
          {facts.post.seedLocalId ? (
            <div>
              <Link to={`/posts/${facts.post.seedLocalId}/edit`} className={pill}>
                Open the post
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-3 border-t border-rule py-3.5">
          {/* The saved copy is ink, never the seal: blue is the record, not the stored bytes (0199). */}
          <h3 className={blockHeading}>{facts.kind === 'page' || facts.kind === 'site' ? 'Saved copy' : 'File'}</h3>
          <p className="m-0 text-[12.5px] text-ink-3" aria-live="polite">
            {fetching ? 'Fetching a copy…' : copyFact}
            {!fetching && facts.run?.droppedImages
              ? ` ${facts.run.droppedImages === 1 ? 'One image' : `${facts.run.droppedImages} images`} over ${fileCapLabel()} ${facts.run.droppedImages === 1 ? 'was' : 'were'} left out.`
              : null}
          </p>
          {hasCopy || canTake ? (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
              {hasCopy && facts.kind === 'page' ? (
                <Link to={savedCopyPath(portfolio, clip)} className={pill}>
                  Open
                </Link>
              ) : null}
              {canTake ? (
                <button type="button" className={underline} disabled={fetching} onClick={() => void takeCopy()}>
                  {hasCopy || facts.file ? 'Take copy again' : 'Take a copy'}
                </button>
              ) : null}
            </div>
          ) : null}
          {fileField && (facts.kind !== 'page' || noPageCopy) ? (
            <Form onSubmit={() => {}}>
              {({ handleSubmit }) => (
                <form onSubmit={handleSubmit}>
                  <FormField
                    modelName="PortfolioClip"
                    propertyName="file"
                    seedLocalId={clip.seedLocalId}
                    seedUid={clip.seedUid}
                    fieldName="clip-file"
                    label={fileField.label}
                    inputType="fileUpload"
                    file={fileField}
                  />
                </form>
              )}
            </Form>
          ) : null}
          {facts.url ? <p className="m-0 break-all font-mono text-[12px] text-ink-2">{facts.url}</p> : null}
        </div>
      )}

      <div className="grid gap-3 border-t border-rule py-3.5">
        <h3 className={blockHeading}>In this portfolio</h3>
        {sections.length > 1 && section ? (
          <label className="block">
            <span className="mb-1.75 block text-[12.5px] font-semibold text-ink-3">Section</span>
            <select
              className="imprint-field"
              value={listEntryId(section)}
              onChange={(e) => void moveTo(e.target.value)}
            >
              {sections.map((s) => (
                <option key={listEntryId(s)} value={listEntryId(s)}>
                  {sectionLabel(s)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
          {featured ? (
            <button type="button" className={pill} onClick={() => void feature(false)}>
              Remove from Featured
            </button>
          ) : (
            <button type="button" className={pill} disabled={featuredFull} onClick={() => void feature(true)}>
              {featuredFull ? `Featured is full (${FEATURED_MAX})` : 'Feature'}
            </button>
          )}
          {section ? (
            <>
              <button type="button" className={underline} disabled={index <= 0} onClick={() => void move(-1)}>
                Move up
              </button>
              <button
                type="button"
                className={underline}
                disabled={index < 0 || index >= shown.length - 1}
                onClick={() => void move(1)}
              >
                Move down
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="border-t border-rule py-3.5">
        <button type="button" className={underline} onClick={() => void remove()}>
          Remove from portfolio
        </button>
      </div>
    </>
  )
}

export default PortfolioItemSheet
