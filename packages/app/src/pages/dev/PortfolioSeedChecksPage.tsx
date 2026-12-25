/**
 * Phase 0 checks for the Portfolio build ("Spec: Portfolio — sections, clips and saved copies"). Dev builds only: the
 * route is registered under `import.meta.env.DEV` in main.tsx. Run it against the twin
 * (`bun run dev:web:twin`); anything published elsewhere is a real, public attestation.
 *
 * Checks 1 and 2 run on Portfolio → PortfolioSection → PortfolioClip (0205) through the Phase 1
 * helpers. Post `html` / `audio` stand in for a clip's saved copy and file.
 *
 *   1. List order: does a reordered list keep its order locally and on EAS?
 *   2. Edited children: does a portfolio's Publish carry edits to a section and clip already published?
 *   4. Sizes: does a ~400 KB html with embedded images and a large audio file publish and read back?
 *
 * The Publish checks for Phases 1–3, on a whole portfolio built through the app's own helpers:
 *
 *   5. Whole portfolio: two sections (date order, manual), a page with a saved copy, an image, a PDF,
 *      audio, one Featured clip.
 *   6. Second round: move, reorder, unfeature, remove a published clip, edit a published clip, and
 *      one Publish for all of it.
 *   7. Public page: the site URL and the widths to check.
 *   8. Signed-in fetch: Add work through `/api/portfolio/resolve`.
 *   9. Pinned post: a post added from Your posts, published with the portfolio, then published
 *      again; the public card prints the version the clip pins.
 *
 * Edits and Publishes happen on the manage page (`/portfolios/:id`); this page only creates the
 * items, says what to expect and prints the read-back.
 *
 * Reads from EAS happen in apps/reader/scripts/check-portfolio-seed.ts. @seedprotocol/query has run in
 * the app since Seed 0.7.3 (helpers/hostListings.ts), but the script reads through the site's query
 * setup with its cache off, and the pinned check reads through the site's own portfolioListing: the
 * code the public page runs. An in-page read would stop checking that code.
 */
import { FC, Profiler, useCallback, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { Item, isValidEasAttestationUid, type IItem } from '@seedprotocol/sdk'
import { useCreateItem, useItem } from '@seedprotocol/react'
import PageContainer from '~/components/Page/PageContainer'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'
import { usePortfolioPublishGraph, useSectionClips } from '~/hooks/usePortfolio'
import {
  createPortfolio,
  createPortfolioClip,
  createPortfolioSection,
} from '~/helpers/createPortfolio'
import { writePortfolioClip } from '~/helpers/portfolioClipFields'
import { entryNamesItem, moveInList, setClipFeatured, type ListItem } from '~/helpers/portfolioLists'
import { findItem, portfolioStore, setItemValue } from '~/helpers/portfolioStore'
import { PORTFOLIO_FILE_MAX_BYTES, fileCapLabel } from '~/helpers/portfolioWork'
import { publicHostOrigin } from '~/helpers/publicHost'
import { resolvePortfolioUrl, type PortfolioResolveResponse } from '~/helpers/portfolioApi'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { useAddPortfolioWork } from '~/services/addPortfolioWork/useAddPortfolioWork'
import { useAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRuns'
import { usePinnedPost } from '~/hooks/usePinnedPosts'
import { pinnedVersionFact } from '~/helpers/portfolioWork'
import { portfolioPath } from '@permapress/imprint'
import { relationIds } from '~/helpers/relationIds'
import PerfHud from '~/components/Dev/PerfHud'
import { onPerfRender, perfTime, usePerfPage, usePerfTrace } from '~/helpers/perfProfile'

// v2: checks 1 and 2 moved from Link to PortfolioSection and PortfolioClip.
const STORAGE_KEY = 'permapress.dev.portfolioSeedChecks.v2'

type Saved = {
  portfolioLocalId?: string
  sectionLocalId?: string
  clipLocalIds?: string[] // A, B, C in list order
  reorderedAt?: number
  postLocalId?: string
  htmlBytes?: number
  audioBytes?: number
  audioName?: string
  whole?: Whole
  /** The empty portfolio for the signed-in fetch (8). */
  fetchPortfolioLocalId?: string
  /** The pinned-post check (9): its post and its portfolio. */
  pinned?: { postLocalId: string; portfolioLocalId: string; firstTitle: string }
}

/** The whole portfolio's clips, by what each tests. */
type Role = 'page' | 'image' | 'link' | 'audio' | 'pdf'
const ROLES: Role[] = ['page', 'image', 'link', 'audio', 'pdf']

type Whole = {
  portfolioLocalId: string
  reportingLocalId: string
  selectedLocalId: string
  clips: Record<Role, string>
  /** Bytes of what was saved, for the read-back. `og` is the page clip's image. */
  bytes: { og: number; image: number; audio: number; pdf: number; copy: number }
  copyImages: number
  /** Unix seconds: when the second round started. Attestations after it are that round's. */
  round2At?: number
  /** The image clip's uid, removed in the second round. */
  removedUid?: string
}

/** The edit the second round makes to the audio clip's title. */
const EDITED_TITLE = 'Harbour radio, part one (edited)'

function load(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Saved
  } catch {
    return {}
  }
}
function persist(s: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Dev page: losing the ids only means starting the check again.
  }
}

/** One step of a check's create run, as a span in the profile (helpers/perfProfile.ts). */
const step = <T,>(check: string, name: string, fn: () => Promise<T> | T): Promise<T> =>
  perfTime(`checks.${check}.${name}`, fn)

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')
const tick = () => new Promise((r) => setTimeout(r, 400))
/** A list relation's ids, read as the manage page reads them (`readRelationList`). */
const listIds = relationIds

const PortfolioSeedChecksPage: FC = () => {
  const [saved, setSaved] = useState<Saved>(load)
  usePerfPage('checks')
  const update = useCallback((patch: Partial<Saved>) => {
    setSaved((prev) => {
      const next = { ...prev, ...patch }
      persist(next)
      return next
    })
  }, [])

  return (
    <PageContainer className="max-w-4xl">
      <div className="px-4 py-8 sm:px-8">
        <h1 className="text-[27px] font-extrabold tracking-[-0.02em]">Portfolio · Phase 0 checks</h1>
        <p className="mt-2 max-w-[62ch] text-sm text-ink-2">
          Dev build only. Run against the twin (<code>bun run dev:web:twin</code>). Each check creates
          its own items. Ids are kept in this browser so you can leave to publish and come back.
          Reads from EAS come from a script; each step prints the command.
        </p>
        <Profiler id="checks.order" onRender={onPerfRender}>
          <OrderAndChildrenCheck saved={saved} update={update} />
        </Profiler>
        <Profiler id="checks.sizes" onRender={onPerfRender}>
          <SizesCheck saved={saved} update={update} />
        </Profiler>
        <h1 className="mt-16 text-[27px] font-extrabold tracking-[-0.02em]">Portfolio · Publish checks</h1>
        <p className="mt-2 max-w-[62ch] text-sm text-ink-2">
          What Phases 1–3 left to run with a wallet. Edits and Publishes happen on the portfolio’s own
          page; come back here for what to expect and the read-back. On staging, every Publish is a
          real, public attestation on OP Sepolia.
        </p>
        <Profiler id="checks.whole" onRender={onPerfRender}>
          <WholePortfolioCheck saved={saved} update={update} />
        </Profiler>
        <Profiler id="checks.fetch" onRender={onPerfRender}>
          <SignedInFetchCheck saved={saved} update={update} />
        </Profiler>
        <Profiler id="checks.pinned" onRender={onPerfRender}>
          <PinnedPostCheck saved={saved} update={update} />
        </Profiler>
        <p className="mt-10 text-sm text-ink-3">
          <button
            type="button"
            className="underline"
            onClick={() => {
              persist({})
              setSaved({})
            }}
          >
            Forget these ids and start again
          </button>{' '}
          (the items stay in the app).
        </p>
      </div>
      <PerfHud />
    </PageContainer>
  )
}

/* ------------------------------------------------------------------ checks 1 and 2 */

const OrderAndChildrenCheck: FC<{ saved: Saved; update: (p: Partial<Saved>) => void }> = ({
  saved,
  update,
}) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { item: portfolio } = useItem({ modelName: 'Portfolio', seedLocalId: saved.portfolioLocalId })
  const { item: section } = useItem({ modelName: 'PortfolioSection', seedLocalId: saved.sectionLocalId })
  const [a, b, c] = saved.clipLocalIds ?? []
  const { item: clipA } = useItem({ modelName: 'PortfolioClip', seedLocalId: a })
  const { item: clipB } = useItem({ modelName: 'PortfolioClip', seedLocalId: b })
  const { item: clipC } = useItem({ modelName: 'PortfolioClip', seedLocalId: c })
  const clips = useMemo(() => [clipA, clipB, clipC] as (Item<any> | undefined)[], [clipA, clipB, clipC])
  const diff = usePublishPendingDiff({
    seedLocalId: saved.portfolioLocalId,
    seedUid: (portfolio as any)?.seedUid,
  })
  const graph = usePortfolioPublishGraph(portfolio)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const { seedLocalId: portfolioLocalId } = await createPortfolio()
      const p: any = await Item.find({ modelName: 'Portfolio', seedLocalId: portfolioLocalId })
      if (!p) throw new Error('createPortfolio made no item')
      p.name = `Phase 0 order ${stamp()}`
      const [sectionLocalId] = listIds(p.sections)
      const s = sectionLocalId && (await Item.find({ modelName: 'PortfolioSection', seedLocalId: sectionLocalId }))
      if (!s) throw new Error('createPortfolio made no Work section')
      // New clips go on top, so C, B, A gives A, B, C.
      const made: Record<string, string> = {}
      for (const letter of ['C', 'B', 'A']) {
        const { seedLocalId } = await createPortfolioClip(s, {
          url: `https://example.com/phase0/${letter.toLowerCase()}`,
          title: letter,
          kind: 'page',
        })
        made[letter] = seedLocalId
      }
      ;(s as any).order = 'manual'
      await tick()
      update({
        portfolioLocalId,
        sectionLocalId,
        clipLocalIds: [made.A!, made.B!, made.C!],
        reorderedAt: undefined,
      })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const reorderAndEdit = async () => {
    if (!section || !clipA || !clipC) return
    setBusy(true)
    setError(null)
    try {
      // C, A, B; nothing on the portfolio itself changes, so its Publish has only children to carry.
      await moveInList(portfolioStore, section, 'clips', clipC, 0)
      ;(clipA as any).title = 'A edited'
      ;(section as any).name = 'Work · reordered'
      await tick()
      update({ reorderedAt: Date.now() })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const p = portfolio as any
  const s = section as any
  const localOrder = listIds(s?.clips)
  const letterOf = (id: string) => {
    const i = clips.findIndex((l: any) => l && (l.seedLocalId === id || l.seedUid === id))
    return i >= 0 ? 'ABC'[i] : '?'
  }
  const allPublished = !!p?.seedUid && !!s?.seedUid && clips.every((l: any) => !!l?.seedUid)
  const command =
    p?.seedUid && allPublished
      ? [
          'cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts',
          `--portfolio ${p.seedUid}`,
          `--section ${s.seedUid}`,
          `--clips ${(saved.reorderedAt ? [clipC, clipA, clipB] : [clipA, clipB, clipC]).map((l: any) => l.seedUid).join(',')}`,
          `--title ${(clipA as any).seedUid}="${saved.reorderedAt ? 'A edited' : 'A'}"`,
          `--name "${saved.reorderedAt ? 'Work · reordered' : 'Work'}"`,
        ].join(' \\\n  ')
      : null

  return (
    <section className="mt-10">
      <SectionLabel>1 and 2 · List order, and edits to published children</SectionLabel>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={!!saved.portfolioLocalId}>
            Create a portfolio (it starts with its Work section) and three clips, A, B, C, in that
            order, with the section on manual order.
          </Step>
          <button type="button" className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy} onClick={() => void step('order', 'create', create)}>
            {saved.portfolioLocalId ? 'Create a fresh set' : 'Create'}
          </button>
          {p && (
            <Facts>
              <li>Portfolio <code>{p.seedLocalId}</code> · {p.seedUid ? <code>{p.seedUid}</code> : 'not published'}</li>
              <li>Section “{String(s?.name ?? '')}” · {s?.seedUid ? <code>{s.seedUid}</code> : 'not published'}</li>
              <li>Local order: <b>{localOrder.map(letterOf).join(' ') || '—'}</b> <span className="text-ink-3">({localOrder.join(', ')})</span></li>
              {clips.map((l: any, i) => (
                <li key={i}>
                  Clip {'ABC'[i]}: “{String(l?.title ?? '')}” · {l?.seedUid ? <code>{l.seedUid}</code> : 'not published'}
                </li>
              ))}
            </Facts>
          )}
        </li>
        <li>
          <Step done={allPublished}>
            Publish the portfolio from its page. Expect the section and the three draft clips to publish with it.
          </Step>
          {p && (
            <RouterLink className="mt-1 inline-block font-semibold underline" to={`/portfolios/${p.seedLocalId}`}>
              Open the portfolio ↗
            </RouterLink>
          )}
          {p?.seedUid && !allPublished && (
            <p className="mt-1 text-ink-2">The portfolio is published but the section or a clip has no uid. That is a finding: note it.</p>
          )}
        </li>
        <li>
          <Step done={!!saved.reorderedAt}>
            Reorder the clips to C, A, B, retitle clip A “A edited”, and rename the section “Work · reordered”.
          </Step>
          <button type="button" className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy || !allPublished} onClick={() => void step('order', 'reorderAndEdit', reorderAndEdit)}>
            Reorder and edit
          </button>
          {saved.reorderedAt && (
            <Facts>
              <li>Portfolio’s own pending count: <b>{diff.pendingValueChangeCount}</b> (expect 0)</li>
              <li>
                Edited published children: <b>{graph.editedPublished.length}</b> with{' '}
                <b>{graph.editedPublishedChangeCount}</b> changes (expect 2 items: the section, for its
                order and name, and clip A)
              </li>
            </Facts>
          )}
        </li>
        <li>
          <Step>Publish the portfolio again from its page (Publish, not New version), then run the read-back:</Step>
          {command && <Command text={command} />}
          <p className="mt-1 text-ink-2">
            Expect order C, A, B, clip A “A edited” and the new section name: Publish runs the edited
            section and clip first (Phase 1). Note how many wallet prompts it asked for, and the cost
            if one showed.
          </p>
        </li>
      </ol>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  )
}

/* ------------------------------------------------------------------ check 4 */

const SizesCheck: FC<{ saved: Saved; update: (p: Partial<Saved>) => void }> = ({ saved, update }) => {
  const { createItem } = useCreateItem()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [audioMb, setAudioMb] = useState(1)
  const [picked, setPicked] = useState<File | null>(null)
  const { item: post } = useItem({ modelName: 'Post', seedLocalId: saved.postLocalId })

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const html = await articleHtmlWithImages()
      const audio = picked ?? noiseWav(audioMb)
      const p: any = await createItem('Post', { title: `Phase 0 sizes ${stamp()}`, summary: '', authors: '[]' })
      if (!p?.seedLocalId) throw new Error('createItem(Post) returned no item')
      p.html = html
      p.audio = audio
      await tick()
      update({
        postLocalId: p.seedLocalId,
        htmlBytes: new Blob([html]).size,
        audioBytes: audio.size,
        audioName: audio.name,
      })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const p = post as any
  return (
    <section className="mt-12">
      <SectionLabel>4 · Saved-copy and file sizes</SectionLabel>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={!!saved.postLocalId}>
            Create a post whose <code>html</code> is an article with four embedded images (about 400 KB),
            and whose <code>audio</code> is a generated file.
          </Step>
          <p className="mt-1 text-ink-2">
            <b>Start at 1 MB.</b> In 0.7.2 a 40 MB file froze the browser while publishing
            ("Change request: publishing a 40 MB file freezes the browser"). Go up a size only after the smaller one
            publishes. Keep the browser’s task manager open and note peak memory for each size.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="text-ink-2">
              Generated WAV:{' '}
              <select className="border-b border-field bg-transparent" value={audioMb} onChange={(e) => setAudioMb(Number(e.target.value))}>
                {[1, 5, 10, 40].map((n) => (
                  <option key={n} value={n}>{n} MB</option>
                ))}
              </select>
            </label>
            <label className="text-ink-2">
              or a real file: <input type="file" accept="audio/*,video/*,application/pdf" onChange={(e) => setPicked(e.target.files?.[0] ?? null)} />
            </label>
            <button type="button" className="rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy} onClick={() => void step('sizes', 'create', create)}>
              {busy ? 'Creating…' : 'Create'}
            </button>
          </div>
          {saved.postLocalId && (
            <Facts>
              <li>Post <code>{saved.postLocalId}</code> · {p?.seedUid ? <code>{p.seedUid}</code> : 'not published'}</li>
              <li>html {fmtBytes(saved.htmlBytes)} · audio {saved.audioName} {fmtBytes(saved.audioBytes)}</li>
            </Facts>
          )}
        </li>
        <li>
          <Step done={!!p?.seedUid}>Publish the post from its page. Note how long Uploading took, and any error.</Step>
          {saved.postLocalId && (
            <RouterLink className="mt-1 inline-block font-semibold underline" to={`/posts/${saved.postLocalId}/edit`}>
              Open the post ↗
            </RouterLink>
          )}
        </li>
        <li>
          <Step>Read it back:</Step>
          {p?.seedUid && (
            <Command text={`cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts \\\n  --post ${p.seedUid} --html-bytes ${saved.htmlBytes} --audio-bytes ${saved.audioBytes}`} />
          )}
        </li>
      </ol>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  )
}

/* ------------------------------------------------------------------ 5–7: the whole portfolio */

const anyOf = (item: unknown) => item as Record<string, any> | undefined
const has = (v: unknown) => (typeof v === 'string' ? v.trim() !== '' : v != null && v !== false)

/** Text properties the read-back compares with what the device holds. */
const CLIP_TEXT_FIELDS = ['url', 'title', 'kind', 'outlet', 'datePublished', 'savedAt', 'width', 'height', 'duration'] as const

/** The expectation `check-portfolio-seed.ts --expect` reads (its `PortfolioExpect`). */
type PortfolioExpect = {
  portfolio: string
  name?: string
  sections: Array<{ uid: string; name?: string; order?: string; layout?: string; clips: string[] }>
  featured: string[]
  clips: Record<string, { fields?: Record<string, string>; copyImages?: number; imageBytes?: number; fileBytes?: number }>
  removed?: string[]
  since?: number
  changed?: string[]
}

/** Polls until `ready` holds for the item, for writes Add work runs after it returns. */
async function waitFor(modelName: string, seedLocalId: string, ready: (item: Record<string, any>) => boolean): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const item = anyOf(await Item.find({ modelName, seedLocalId }))
    if (item && ready(item)) return
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`${modelName} ${seedLocalId} wasn’t written within 10 s`)
}

const WholePortfolioCheck: FC<{ saved: Saved; update: (p: Partial<Saved>) => void }> = ({ saved, update }) => {
  const { addFiles } = useAddPortfolioWork()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const w = saved.whole
  const { item: portfolio } = useItem({ modelName: 'Portfolio', seedLocalId: w?.portfolioLocalId })
  const { item: reporting } = useItem({ modelName: 'PortfolioSection', seedLocalId: w?.reportingLocalId })
  const { item: selected } = useItem({ modelName: 'PortfolioSection', seedLocalId: w?.selectedLocalId })
  const { item: page } = useItem({ modelName: 'PortfolioClip', seedLocalId: w?.clips.page })
  const { item: image } = useItem({ modelName: 'PortfolioClip', seedLocalId: w?.clips.image })
  const { item: link } = useItem({ modelName: 'PortfolioClip', seedLocalId: w?.clips.link })
  const { item: audio } = useItem({ modelName: 'PortfolioClip', seedLocalId: w?.clips.audio })
  const { item: pdf } = useItem({ modelName: 'PortfolioClip', seedLocalId: w?.clips.pdf })
  const clips = useMemo(() => ({ page, image, link, audio, pdf }) as Record<Role, Item<any> | undefined>, [page, image, link, audio, pdf])
  const diff = usePublishPendingDiff({ seedLocalId: w?.portfolioLocalId, seedUid: anyOf(portfolio)?.seedUid })
  const graph = usePortfolioPublishGraph(portfolio)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const { seedLocalId: portfolioLocalId } = await step('whole', 'createPortfolio', () => createPortfolio())
      const p = await step('whole', 'findPortfolio', () => findItem('Portfolio', portfolioLocalId))
      if (!p) throw new Error('createPortfolio made no item')
      await step('whole', 'namePortfolio', () => setItemValue(p, 'name', `Publish checks ${stamp()}`))
      const [reportingLocalId] = listIds(anyOf(p)?.sections)
      const s1 =
        reportingLocalId &&
        (await step('whole', 'findReporting', () => findItem('PortfolioSection', reportingLocalId)))
      if (!s1) throw new Error('createPortfolio made no Work section')
      await step('whole', 'nameReporting', () => setItemValue(s1, 'name', 'Reporting'))

      // Reporting, date order. Each add goes on top, so the list reads page, image, link: newest first.
      const { seedLocalId: linkId } = await step('whole', 'createLinkClip', () =>
        createPortfolioClip(s1, {
          url: 'https://example.com/portfolio-checks/dredging-contract',
          title: 'The dredging contract never went to tender',
          kind: 'page',
          outlet: 'Example Gazette',
          datePublished: '2023-02-10',
        }),
      )
      const imageFile = await step('whole', 'makeImage', () => noisePng(320, 240, 'harbour-crane-at-dawn.png'))
      const [imageId] = await step('whole', 'addImageFile', () => addFiles(s1, [{ file: imageFile, kind: 'image' }]))
      const copy = await step('whole', 'makeCopyHtml', () => articleHtmlWithImages())
      const og = noiseCanvas(200, 120).toDataURL('image/png')
      const { seedLocalId: pageId } = await step('whole', 'createPageClip', () =>
        createPortfolioClip(s1, {
          url: 'https://example.com/portfolio-checks/harbour-pensions',
          title: 'The pension fund that bought a dredger',
          kind: 'page',
          outlet: 'Example Gazette',
          datePublished: '2025-06-03',
        }),
      )
      await step('whole', 'writePageClip', () =>
        writePortfolioClip(pageId, { text: { savedAt: new Date().toISOString() }, image: og, copy }),
      )

      // Selected work, manual order, grid: audio then the PDF, in the order dropped.
      const { seedLocalId: selectedLocalId } = await step('whole', 'createSelectedSection', () =>
        createPortfolioSection(p, 'Selected work'),
      )
      const s2 = await step('whole', 'findSelected', () =>
        findItem('PortfolioSection', selectedLocalId),
      )
      if (!s2) throw new Error('createPortfolioSection made no item')
      await step('whole', 'setSelectedOrder', () => setItemValue(s2, 'order', 'manual'))
      await step('whole', 'setSelectedLayout', () => setItemValue(s2, 'layout', 'grid'))
      const audioFile = noiseWav(0.25, 'harbour-radio-part-one.wav')
      const pdfFile = tinyPdf('dredging-tender-record.pdf')
      const [audioId, pdfId] = await step('whole', 'addAudioAndPdf', () =>
        addFiles(s2, [
          { file: audioFile, kind: 'audio' },
          { file: pdfFile, kind: 'document' },
        ]),
      )
      if (!imageId || !audioId || !pdfId) throw new Error('Add work made no clip for a file')

      const pageItem = await step('whole', 'findPageClip', () => findItem('PortfolioClip', pageId))
      if (!pageItem) throw new Error('The page clip isn’t on this device')
      const featured = await step('whole', 'featurePageClip', () => setClipFeatured(portfolioStore, p, pageItem, true))
      if (!featured.ok) throw new Error('Featured refused the page clip')

      await step('whole', 'waitForFiles', () =>
        Promise.all([
          waitFor('PortfolioClip', imageId, (c) => has(c.image)),
          waitFor('PortfolioClip', audioId, (c) => has(c.file)),
          waitFor('PortfolioClip', pdfId, (c) => has(c.file)),
        ]),
      )
      const imageClip = await step('whole', 'findImageClip', () => findItem('PortfolioClip', imageId))
      if (imageClip) await step('whole', 'dateImageClip', () => setItemValue(imageClip, 'datePublished', '2024-11-20'))
      await tick()
      update({
        whole: {
          portfolioLocalId,
          reportingLocalId,
          selectedLocalId,
          clips: { page: pageId, image: imageId, link: linkId, audio: audioId, pdf: pdfId },
          bytes: {
            og: dataUrlBytes(og),
            image: imageFile.size,
            audio: audioFile.size,
            pdf: pdfFile.size,
            copy: new Blob([copy]).size,
          },
          copyImages: 4,
        },
      })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const p = anyOf(portfolio)
  const items: ListItem[] = [reporting, selected, ...ROLES.map((r) => clips[r])].filter((i): i is Item<any> => !!i) as ListItem[]
  const roleOf = (entry: string): Role | '?' => ROLES.find((r) => clips[r] && entryNamesItem(entry, clips[r] as ListItem)) ?? '?'
  const uidOf = (entry: string): string | null => {
    const item = items.find((i) => entryNamesItem(entry, i))
    if (item?.seedUid) return item.seedUid
    return isValidEasAttestationUid(entry) ? entry : null
  }
  const reportingIds = listIds(anyOf(reporting)?.clips)
  const selectedIds = listIds(anyOf(selected)?.clips)
  const featuredIds = listIds(p?.featured)
  const named = (ids: string[]) => ids.map(roleOf).join(', ') || 'none'
  const everything = [portfolio, reporting, selected, ...ROLES.map((r) => clips[r])]
  const allPublished = !!w && everything.every((i) => !!anyOf(i)?.seedUid)
  const settled = allPublished && diff.pendingValueChangeCount === 0 && graph.editedPublishedChangeCount === 0
  usePerfTrace('checks.whole.allPublished', allPublished)
  usePerfTrace('checks.whole.pendingCount', diff.pendingValueChangeCount + graph.editedPublishedChangeCount)
  usePerfTrace('checks.whole.settled', settled)

  /** What the device holds, as the read-back's `--expect`. Null until every listed item has a uid. */
  const expectation = (round2: boolean): PortfolioExpect | null => {
    if (!w || !p?.seedUid || !reporting || !selected) return null
    const sections: PortfolioExpect['sections'] = []
    for (const s of [reporting, selected].map(anyOf)) {
      const ids = listIds(s?.clips).map(uidOf)
      if (!s?.seedUid || ids.some((u) => !u)) return null
      sections.push({ uid: s.seedUid, name: String(s.name ?? ''), order: String(s.order ?? ''), layout: String(s.layout ?? ''), clips: ids as string[] })
    }
    const featured = featuredIds.map(uidOf)
    if (featured.some((u) => !u)) return null
    const out: PortfolioExpect = { portfolio: p.seedUid, name: String(p.name ?? ''), sections, featured: featured as string[], clips: {} }
    for (const role of ROLES) {
      const c = anyOf(clips[role])
      if (!c?.seedUid) return null
      if (round2 && role === 'image') continue
      const fields: Record<string, string> = {}
      for (const key of CLIP_TEXT_FIELDS) if (has(c[key])) fields[key] = String(c[key])
      out.clips[c.seedUid] = {
        fields,
        ...(role === 'page' ? { copyImages: w.copyImages, imageBytes: w.bytes.og } : {}),
        ...(role === 'image' ? { imageBytes: w.bytes.image } : {}),
        ...(role === 'audio' ? { fileBytes: w.bytes.audio } : {}),
        ...(role === 'pdf' ? { fileBytes: w.bytes.pdf } : {}),
      }
    }
    if (round2) {
      const removed = w.removedUid ?? anyOf(clips.image)?.seedUid
      if (removed) out.removed = [removed]
      if (w.round2At) {
        out.since = w.round2At
        out.changed = [p.seedUid, sections[0]!.uid, sections[1]!.uid, anyOf(clips.audio)!.seedUid]
      }
    }
    return out
  }
  const command = (round2: boolean) => {
    const e = expectation(round2)
    return e ? `cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts \\\n  --expect '${JSON.stringify(e).replace(/'/g, `'\\''`)}'` : null
  }

  // The second round, as the device holds it now.
  const L = clips.link as ListItem | undefined
  const I = clips.image as ListItem | undefined
  const P = clips.page as ListItem | undefined
  const in_ = (ids: string[], item?: ListItem) => !!item && ids.some((id) => entryNamesItem(id, item))
  const round2 = {
    moved: in_(selectedIds, L) && !in_(reportingIds, L),
    reordered: selectedIds.map(roleOf).join(',') === 'pdf,link,audio',
    unfeatured: !!P && !in_(featuredIds, P) && featuredIds.length === 0,
    removed: !!I && !in_(reportingIds, I) && !in_(selectedIds, I) && !in_(featuredIds, I),
    edited: String(anyOf(clips.audio)?.title ?? '') === EDITED_TITLE,
  }
  const round2Ready = Object.values(round2).every(Boolean)
  const round2Published = !!w?.round2At && round2Ready && diff.pendingValueChangeCount === 0 && graph.editedPublishedChangeCount === 0

  const site = sitePortfolioUrl(p)

  return (
    <section className="mt-10">
      <SectionLabel>5 · The whole portfolio</SectionLabel>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={!!w}>
            Create a portfolio with two sections. <b>Reporting</b> (date order, list): a page with a
            saved copy holding four embedded images and an og image, a photograph, and a link only.
            <b> Selected work</b> (manual order, grid): an audio file and a PDF, each well under the{' '}
            {fileCapLabel()} cap. The page is Featured. Files go through Add work’s
            own path, as a drop would.
          </Step>
          <button type="button" className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy} onClick={() => void step('whole', 'create', create)}>
            {busy ? 'Creating…' : w ? 'Create a fresh portfolio' : 'Create'}
          </button>
          {w && p && (
            <Facts>
              <li>Portfolio “{String(p.name ?? '')}” <code>{p.seedLocalId}</code> · {p.seedUid ? <code>{p.seedUid}</code> : 'not published'}</li>
              <li>Reporting ({String(anyOf(reporting)?.order ?? '')}): <b>{named(reportingIds)}</b> · Selected work ({String(anyOf(selected)?.order ?? '')}, {String(anyOf(selected)?.layout ?? '')}): <b>{named(selectedIds)}</b> · Featured: <b>{named(featuredIds)}</b></li>
              {ROLES.map((role) => {
                const c = anyOf(clips[role])
                return (
                  <li key={role}>
                    {role}: “{String(c?.title ?? '')}” · {String(c?.kind ?? '')}
                    {has(c?.copy) ? ' · copy' : ''}
                    {has(c?.image) ? ' · image' : ''}
                    {has(c?.file) ? ' · file' : ''} · {c?.seedUid ? <code>{c.seedUid}</code> : 'not published'}
                  </li>
                )
              })}
              <li>Saved: copy {fmtBytes(w.bytes.copy)} with {w.copyImages} images · og {fmtBytes(w.bytes.og)} · photo {fmtBytes(w.bytes.image)} · audio {fmtBytes(w.bytes.audio)} · PDF {fmtBytes(w.bytes.pdf)}</li>
            </Facts>
          )}
        </li>
        <li>
          <Step done={allPublished}>
            Publish the portfolio from its page. Expect every section and clip to publish with it as
            drafts. Note the estimate, the wallet prompts and how long Uploading took.
          </Step>
          {p && <ManageLink localId={p.seedLocalId} />}
          {p?.seedUid && !allPublished && (
            <p className="mt-1 text-ink-2">The portfolio is published but a section or clip has no uid. That is a finding: note it.</p>
          )}
          {allPublished && !settled && !w?.round2At && (
            <p className="mt-1 text-ink-2">Published, but the head still counts {diff.pendingValueChangeCount + graph.editedPublishedChangeCount} changes. That is a finding: note which.</p>
          )}
        </li>
        <li>
          <Step>Read it back. Expect sections, clips and Featured in this order, each clip’s fields, the copy hydrated with four images and no <code>data:</code> left, and each file’s size:</Step>
          {allPublished && !w?.round2At && <Command text={command(false) ?? ''} />}
          {w?.round2At && <p className="mt-1 text-ink-3">The second round has started; this command would now describe it.</p>}
        </li>
      </ol>

      <div className="mt-10"><SectionLabel>6 · The second round</SectionLabel></div>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={!!w?.round2At}>
            Start the round once the first read-back passes. This records the time; attestations after
            it count as this round’s.
          </Step>
          <button
            type="button"
            className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40"
            disabled={!settled || !!w?.round2At}
            onClick={() => w && update({ whole: { ...w, round2At: Math.floor(Date.now() / 1000), removedUid: anyOf(clips.image)?.seedUid } })}
          >
            Start the second round
          </button>
        </li>
        <li>
          <Step done={round2Ready}>On the portfolio’s page, in this order, without publishing between:</Step>
          {p && <ManageLink localId={p.seedLocalId} />}
          <ul className="mt-2 space-y-1 text-ink-2">
            <Todo done={round2.moved}>Open “{String(anyOf(clips.link)?.title ?? 'the link')}” and move it to Selected work (it lands on top).</Todo>
            <Todo done={round2.reordered}>In Selected work, move the PDF to the top: PDF, link, audio. Now: {named(selectedIds)}.</Todo>
            <Todo done={round2.unfeatured}>Unfeature the page. Featured now: {named(featuredIds)}.</Todo>
            <Todo done={round2.removed}>Remove the photograph from the portfolio, and let the Undo toast close.</Todo>
            <Todo done={round2.edited}>Retitle the audio clip “{EDITED_TITLE}”.</Todo>
          </ul>
          {w?.round2At && (
            <Facts>
              <li>Portfolio’s own pending count: <b>{diff.pendingValueChangeCount}</b> (expect 1: Featured)</li>
              <li>
                Edited published children: <b>{graph.editedPublished.length}</b> with <b>{graph.editedPublishedChangeCount}</b> changes (expect 3 and 3:
                Reporting’s and Selected work’s clips, and the audio clip’s title). The head’s count: expect <b>4</b>.
              </li>
              <li>Edited children now: {graph.editedPublished.map((i) => String(anyOf(i)?.name ?? anyOf(i)?.title ?? i.seedLocalId)).join(', ') || 'none'}</li>
            </Facts>
          )}
        </li>
        <li>
          <Step done={round2Published}>
            Publish once from the portfolio’s page (Publish, not New version). Expect the two sections
            and the audio clip to run first, then the portfolio. Note the wallet prompts and the estimate.
          </Step>
        </li>
        <li>
          <Step>
            Read it back. Expect the new lists, no Featured, the edited title, the photograph in no list
            but still on EAS (removed, not Unpublished), and the four changed items attested close together:
          </Step>
          {round2Published && <Command text={command(true) ?? ''} />}
        </li>
      </ol>

      <div className="mt-10"><SectionLabel>7 · The public page</SectionLabel></div>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step>
            After each Publish, open the portfolio on the site at desktop width, 768 and 390. Until
            Phase 4 lands on <code>staging</code> the page is the stub.
          </Step>
          {p?.seedUid ? (
            <p className="mt-1">
              <a className="font-semibold underline" href={site.url} target="_blank" rel="noreferrer">{site.url}</a>
              {site.note && <span className="text-ink-3"> ({site.note})</span>}
            </p>
          ) : (
            <p className="mt-1 text-ink-3">Publish the portfolio first.</p>
          )}
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
            <li>First round: the section links (two sections), Featured with the page, Reporting as a list newest first (page, photograph, link), Selected work as a grid (audio, PDF).</li>
            <li>Second round: no Featured, Reporting with the page only, Selected work as PDF, link, audio, the edited title, no photograph.</li>
            <li>At each width: no horizontal scroll; the audio plays; the page card says its copy was saved, as text.</li>
            <li>The same portfolio published from staging is a real, public attestation on OP Sepolia.</li>
          </ul>
        </li>
      </ol>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  )
}

/** The site's page for a portfolio: the public host, or on the twin the site beside this app. */
function sitePortfolioUrl(p: Record<string, any> | undefined): { url: string; note?: string } {
  const path = p?.seedUid ? portfolioPath({ seedUid: p.seedUid, data: { slug: String(p.slug ?? ''), name: String(p.name ?? '') } }) : ''
  if (publicHostOrigin) return { url: `${publicHostOrigin}${path}` }
  const { protocol, hostname, port } = window.location
  if (hostname.startsWith('app.')) return { url: `${protocol}//${hostname.slice(4)}${port ? `:${port}` : ''}${path}`, note: 'the site beside this app' }
  return { url: path, note: 'no public host here: open it on the site’s origin' }
}

/* ------------------------------------------------------------------ 8: signed-in fetch */

const FETCH_URLS: Array<{ state: PortfolioResolveResponse['state']; url: string; expect: string }> = [
  {
    state: 'ok',
    url: 'https://www.nasa.gov/ames/dr-natasha-schatzman-receives-vertical-flight-society-vfs-award/',
    expect: 'Fetching · Reading · Saving a copy, then “Copy saved {today}”. Title, outlet (NASA) and date from the page; Open shows the copy.',
  },
  {
    state: 'unreadable',
    url: 'https://www.nytimes.com/',
    expect: '“Couldn’t read this page.” The slug title stays; the sheet offers Title as it ran and Drop a PDF….',
  },
  {
    state: 'gone',
    url: 'https://example.com/nope',
    expect: '“This page is gone.” The row keeps its link and slug title.',
  },
]

const SignedInFetchCheck: FC<{ saved: Saved; update: (p: Partial<Saved>) => void }> = ({ saved, update }) => {
  const { billingEnabled, token, ensureSession } = useBillingSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [direct, setDirect] = useState<Record<string, PortfolioResolveResponse | string>>({})
  const { item: portfolio } = useItem({ modelName: 'Portfolio', seedLocalId: saved.fetchPortfolioLocalId })
  const [sectionLocalId] = listIds(anyOf(portfolio)?.sections)
  const { item: section } = useItem({ modelName: 'PortfolioSection', seedLocalId: sectionLocalId })
  const { clips } = useSectionClips(section)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const { seedLocalId } = await createPortfolio()
      const p = await Item.find({ modelName: 'Portfolio', seedLocalId })
      if (p) await setItemValue(p, 'name', `Add work check ${stamp()}`)
      update({ fetchPortfolioLocalId: seedLocalId })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  /** The endpoint on its own, without a clip: what the row should end up saying. Reads only. */
  const resolveDirect = async (url: string) => {
    setDirect((d) => ({ ...d, [url]: 'Resolving…' }))
    try {
      const jwt = token ?? (await ensureSession())
      if (!jwt) throw new Error('No billing session: sign in first.')
      const r = await resolvePortfolioUrl(jwt, url, PORTFOLIO_FILE_MAX_BYTES)
      setDirect((d) => ({ ...d, [url]: r }))
    } catch (e) {
      setDirect((d) => ({ ...d, [url]: String((e as Error)?.message ?? e) }))
    }
  }

  return (
    <section className="mt-12">
      <SectionLabel>8 · Add work, signed in</SectionLabel>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={billingEnabled}>
            Run the app with the billing API (<code>bun run dev:web:twin:api</code>, with permapress-api running), or use staging, and sign in.
          </Step>
          {!billingEnabled && <p className="mt-1 text-ink-2">This app has no billing API, so Add work leaves links as links.</p>}
        </li>
        <li>
          <Step done={!!saved.fetchPortfolioLocalId}>Create an empty portfolio for this check, so it doesn’t change 5 and 6.</Step>
          <button type="button" className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy} onClick={() => void step('fetch', 'create', create)}>
            {saved.fetchPortfolioLocalId ? 'Create a fresh one' : 'Create'}
          </button>
          {portfolio && <ManageLink localId={anyOf(portfolio)?.seedLocalId} />}
        </li>
        <li>
          <Step>On its page, paste these into Add work, one per line, and watch each row:</Step>
          <ul className="mt-2 space-y-2">
            {FETCH_URLS.map((f) => {
              const r = direct[f.url]
              return (
                <li key={f.url}>
                  <code className="break-all">{f.url}</code> · <b>{f.state}</b>
                  <p className="m-0 text-ink-2">{f.expect}</p>
                  {billingEnabled && (
                    <button type="button" className="text-ink-3 underline" onClick={() => void resolveDirect(f.url)}>
                      Ask the endpoint directly
                    </button>
                  )}
                  {r && (
                    <p className="m-0 text-[12.5px] text-ink-2">
                      {typeof r === 'string'
                        ? r
                        : `state ${r.state} · kind ${r.kind} · “${r.title ?? ''}” · ${r.outlet ?? ''} · ${r.datePublished ?? 'no date'} · html ${r.html ? fmtBytes(new Blob([r.html]).size) : 'none'} · image ${r.imageUrl ? 'yes' : 'no'}${r.fileBytes ? ` · file ${fmtBytes(r.fileBytes)}` : ''}`}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
          {clips.length > 0 && (
            <Facts>
              {clips.map((c) => (
                <FetchedClip key={c.seedLocalId} clip={c} />
              ))}
            </Facts>
          )}
        </li>
        <li>
          <Step>
            Publish it if you want the copy on EAS too; read back with section 5’s check on your own
            portfolio. Note anything a row said that the list above doesn’t.
          </Step>
        </li>
      </ol>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  )
}

/* ------------------------------------------------------------------ 9: a pinned post */

/** The second Publish's title: the pinned version must not take it. */
const secondTitle = (first: string) => `${first} (second version)`

const PinnedPostCheck: FC<{ saved: Saved; update: (p: Partial<Saved>) => void }> = ({ saved, update }) => {
  const { createItem } = useCreateItem()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pin = saved.pinned
  const { item: post } = useItem({ modelName: 'Post', seedLocalId: pin?.postLocalId })
  const { item: portfolio } = useItem({ modelName: 'Portfolio', seedLocalId: pin?.portfolioLocalId })
  const [sectionLocalId] = listIds(anyOf(portfolio)?.sections)
  const { item: section } = useItem({ modelName: 'PortfolioSection', seedLocalId: sectionLocalId })
  const { clips } = useSectionClips(section)
  const clip = clips.find((c) => anyOf(c)?.kind === 'post')
  const c = anyOf(clip)
  const pinned = usePinnedPost(typeof c?.post === 'string' ? c.post : '', typeof c?.postVersion === 'string' ? c.postVersion : '', clip)
  const p = anyOf(post)
  const postPublished = isValidEasAttestationUid(String(p?.seedUid ?? ''))
  const portfolioPublished = isValidEasAttestationUid(String(anyOf(portfolio)?.seedUid ?? '')) && isValidEasAttestationUid(String(c?.seedUid ?? ''))
  const republished = !!pin && String(p?.title ?? '') === secondTitle(pin.firstTitle)

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const firstTitle = `Pinned post check ${stamp()}`
      const created = await createItem('Post')
      if (!created?.seedLocalId) throw new Error('createItem made no post')
      const found = await Item.find({ modelName: 'Post', seedLocalId: created.seedLocalId })
      if (!found) throw new Error('The new post isn’t on this device')
      await setItemValue(found, 'title', firstTitle)
      await setItemValue(found, 'summary', 'The first version, which the portfolio pins.')
      const { seedLocalId: portfolioLocalId } = await createPortfolio()
      const pf = await Item.find({ modelName: 'Portfolio', seedLocalId: portfolioLocalId })
      if (pf) await setItemValue(pf, 'name', `Pinned post check ${stamp()}`)
      update({ pinned: { postLocalId: created.seedLocalId, portfolioLocalId, firstTitle } })
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const command =
    pin && portfolioPublished && c?.postVersion
      ? `cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts --pinned '${JSON.stringify({
          portfolio: anyOf(portfolio)?.seedUid,
          clip: c.seedUid,
          post: p?.seedUid,
          version: c.postVersion,
          // What was pinned, not what the device holds for that version now: a patch Publish of
          // the post changes the latter.
          title: pin.firstTitle,
        })}'`
      : null

  return (
    <section className="mt-12">
      <SectionLabel>9 · A pinned post</SectionLabel>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm">
        <li>
          <Step done={!!pin}>Create a post and an empty portfolio for this check.</Step>
          <button type="button" className="mt-2 rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40" disabled={busy} onClick={() => void step('pinned', 'create', create)}>
            {pin ? 'Create fresh ones' : 'Create'}
          </button>
        </li>
        {pin && (
          <>
            <li>
              <Step done={postPublished}>Publish the post from its own page.</Step>
              <RouterLink className="mt-1 inline-block font-semibold underline" to={`/posts/${pin.postLocalId}/edit`}>
                Open the post ↗
              </RouterLink>
            </li>
            <li>
              <Step done={!!clip}>
                On the portfolio’s page, open Add work, then <i>your posts</i>, and add “{pin.firstTitle}”. The row
                should say <i>Version 1 pinned</i> and its sheet the same, with no saved copy.
              </Step>
              <ManageLink localId={pin.portfolioLocalId} />
              {clip && (
                <Facts>
                  <li>
                    kind {String(c?.kind ?? '')} · post {String(c?.post ?? '').slice(0, 12)}… · pins {String(c?.postVersion ?? '').slice(0, 12)}… ·{' '}
                    {pinnedVersionFact(pinned.number)} · “{pinned.words?.title ?? ''}” · title of its own: {has(c?.title) ? `“${String(c?.title)}”` : 'none'}
                  </li>
                </Facts>
              )}
            </li>
            <li>
              <Step done={portfolioPublished}>Publish the portfolio. Then read back:</Step>
              {command && <Command text={command} />}
              <p className="m-0 mt-1 text-ink-2">Expect PASS on every line, and the card printing “{pin.firstTitle}”.</p>
            </li>
            <li>
              <Step done={republished}>
                Retitle the post “{secondTitle(pin.firstTitle)}” and Publish it again. Then run the same read-back.
              </Step>
              <p className="m-0 mt-1 text-ink-2">
                The card should still print “{pin.firstTitle}”. If the post’s Publish was a patch, it attested onto the
                pinned version: the read-back notes that the pin is the head and fails the title line. That case is
                undecided (portfolio-build.md, Phase 4); record which happened.
              </p>
            </li>
            <li>
              <Step>Open the public page (section 7’s address for this portfolio) at desktop, 768 and 390: the card prints the pinned title and summary, with <i>Read</i>.</Step>
            </li>
          </>
        )}
      </ol>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  )
}

const FetchedClip: FC<{ clip: IItem<any> }> = ({ clip }) => {
  const run = useAddWorkRun(clip.seedLocalId)
  const c = anyOf(clip)
  return (
    <li>
      “{String(c?.title ?? '')}” · {String(c?.kind ?? '')} · {String(c?.outlet ?? '') || 'no outlet'} · {String(c?.datePublished ?? '') || 'no date'}
      {has(c?.copy) ? ' · copy' : ''}
      {has(c?.savedAt) ? ` · saved ${String(c?.savedAt).slice(0, 16)}` : ''}
      {has(c?.image) ? ' · image' : ''}
      {has(c?.file) ? ' · file' : ''} · run: {run ? (run.step === 'done' ? String(run.result) : run.step) : 'none this page load'}
    </li>
  )
}

const ManageLink: FC<{ localId?: string }> = ({ localId }) =>
  localId ? (
    <RouterLink className="mt-1 inline-block font-semibold underline" to={`/portfolios/${localId}`}>
      Open the portfolio ↗
    </RouterLink>
  ) : null

const Todo: FC<{ done: boolean; children: React.ReactNode }> = ({ done, children }) => (
  <li className={done ? 'text-ink-3' : undefined}>
    {done ? 'Done · ' : '· '}
    {children}
  </li>
)

/* ------------------------------------------------------------------ bits */

const SectionLabel: FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-3">
    <h2 className="m-0 whitespace-nowrap text-xs font-bold uppercase tracking-[.06em] text-ink-2">{children}</h2>
    <span className="h-px flex-1 bg-rule" />
  </div>
)
const Step: FC<{ done?: boolean; children: React.ReactNode }> = ({ done, children }) => (
  <p className="m-0">
    {children} {done && <span className="text-ink-3">Done.</span>}
  </p>
)
const Facts: FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="mt-2 space-y-0.5 text-[12.5px] text-ink-2">{children}</ul>
)
const Command: FC<{ text: string }> = ({ text }) => (
  <pre className="mt-2 overflow-x-auto bg-wash p-3 font-mono text-xs">{text}</pre>
)
const fmtBytes = (n?: number) => (n == null ? '' : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`)

/** A fictional article with four embedded PNGs of noise (noise doesn't compress, so the size is real). */
async function articleHtmlWithImages(): Promise<string> {
  const img = () => noiseCanvas(160, 160).toDataURL('image/png')
  const para =
    '<p>The harbour authority confirmed on Tuesday that the dredging contract was never put out to tender. Records show the fund’s investment committee approved the purchase after a single meeting.</p>'
  const body = Array.from({ length: 4 }, (_, i) => `<h2>Part ${i + 1}</h2>${para.repeat(12)}<figure><img src="${img()}" alt="Figure ${i + 1}"></figure>`).join('')
  return `<article><h1>Phase 0 saved copy</h1>${body}</article>`
}

/** A canvas of noise. Noise doesn't compress, so a PNG of it is as large as it looks. */
function noiseCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!
  const data = ctx.createImageData(width, height)
  for (let i = 0; i < data.data.length; i++) data.data[i] = i % 4 === 3 ? 255 : (Math.random() * 256) | 0
  ctx.putImageData(data, 0, 0)
  return c
}

async function noisePng(width: number, height: number, name: string): Promise<File> {
  const blob = await new Promise<Blob | null>((r) => noiseCanvas(width, height).toBlob(r, 'image/png'))
  if (!blob) throw new Error('The canvas made no PNG')
  return new File([blob], name, { type: 'image/png' })
}

/** Bytes a data URL holds, from its base64 length. */
function dataUrlBytes(src: string): number {
  const b64 = src.slice(src.indexOf(',') + 1)
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0)
}

/** A one-page PDF with a line of text, about 600 bytes. */
function tinyPdf(name: string): File {
  const text = 'BT /F1 18 Tf 72 720 Td (The dredging tender record, 2023) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new File([pdf], name, { type: 'application/pdf' })
}

/** A mono 16-bit WAV of noise, `mb` megabytes. */
function noiseWav(mb: number, name = `phase0-noise-${mb}mb.wav`): File {
  const dataBytes = Math.round(mb * 1024 * 1024) & ~1
  const buf = new ArrayBuffer(44 + dataBytes)
  const v = new DataView(buf)
  const w = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  w(36, 'data'); v.setUint32(40, dataBytes, true)
  const bytes = new Uint8Array(buf, 44)
  for (let i = 0; i < bytes.length; i += 65536) crypto.getRandomValues(bytes.subarray(i, Math.min(i + 65536, bytes.length)))
  return new File([buf], name, { type: 'audio/wav' })
}

export default PortfolioSeedChecksPage
