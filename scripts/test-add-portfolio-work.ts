/**
 * The Add work machine (portfolio-build.md, Phase 3) against resolve responses recorded from
 * permapress-api's `resolve_portfolio_url` through a local feed-ingest on 2026-10-17
 * (`scripts/fixtures/portfolio-resolve/`). No SDK: writes, media and measuring are mocks.
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createLockTable, createRuns, type RunStore } from 'durable-runs'
import { memoryStore } from 'durable-runs/memory'
import { crashMatrix } from 'durable-runs/testing'
import { platformForUrl } from '../packages/imprint/src/platforms'
import type { PortfolioImageCandidate, PortfolioResolveResponse } from '../packages/app/src/helpers/portfolioApi'
import {
  PORTFOLIO_FILE_MAX_BYTES,
  fileCapLabel,
  kindForFile,
  parseDroppedFiles,
  refusedFilesSentence,
  titleFromFileName,
} from '../packages/app/src/helpers/portfolioWork'
import {
  STEP_WORDS,
  createAddWorkRun,
  dateOnly,
  keepEdits,
  probeChoiceIndex,
  readPickedImage,
  resultOf,
  stepOf,
  type AddWorkDeps,
  type AddWorkInput,
  type AddWorkResult,
  type ClipWrite,
} from '../packages/app/src/services/addPortfolioWork/addPortfolioWorkRun'

type Recording = {
  url: string
  response: PortfolioResolveResponse
  media: Record<string, { contentType: string; base64: string }>
}

const FIXTURES = join(import.meta.dirname, 'fixtures/portfolio-resolve')
const recordings: Record<string, Recording> = Object.fromEntries(
  readdirSync(FIXTURES)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(join(FIXTURES, f), 'utf8')) as Recording]),
)

const NOW = '2026-10-17T06:00:00.000Z'
/** Stands in for a rendered platform icon (0318). */
const ICON_PNG = new Uint8Array([9, 9, 9, 9])

type Harness = {
  deps: AddWorkDeps
  writes: Array<{ clipId: string; fields: ClipWrite }>
  fetched: string[]
}

function harness(rec: Recording | null, over: Partial<AddWorkDeps> = {}): Harness {
  const writes: Harness['writes'] = []
  const fetched: string[] = []
  const deps: AddWorkDeps = {
    resolve: async () => rec?.response ?? null,
    fetchMedia: async (path) => {
      fetched.push(path)
      const media = rec?.media[path]
      if (!media) throw new Error(`no recorded media for ${path}`)
      return new Blob([Buffer.from(media.base64, 'base64')], { type: media.contentType })
    },
    write: async (clipId, fields) => {
      writes.push({ clipId, fields })
    },
    measure: async (_blob, kind) => (kind === 'image' ? { width: 72, height: 48 } : kind === 'audio' ? { duration: 761.4 } : {}),
    read: async () => ({ text: {} }),
    trimCopy: (html) => ({ html, dropped: 0 }),
    platformIcon: async (url) => (platformForUrl(url) ? new Blob([ICON_PNG], { type: 'image/png' }) : null),
    now: () => NOW,
    maxFileBytes: PORTFOLIO_FILE_MAX_BYTES,
    ...over,
  }
  return { deps, writes, fetched }
}

/** Runs it to its end and records the steps a row would have shown. */
async function run(
  input: AddWorkInput & { deps: AddWorkDeps },
): Promise<{ result: AddWorkResult | undefined; steps: string[]; dropped: number }> {
  const { deps, ...rest } = input
  const inner = memoryStore()
  const steps: string[] = []
  const see = (step: string) => {
    if (steps[steps.length - 1] !== step) steps.push(step)
  }
  const store: RunStore = {
    ...inner,
    durable: true,
    write: async (id, claim, change) => {
      const written = await inner.write(id, claim, change)
      const found = await inner.get(id)
      if (found && change.run?.currentStep) see(stepOf(found.run))
      return written
    },
  }
  const runs = createRuns({
    store,
    definitions: [createAddWorkRun(deps)],
    resources: { seed: () => true },
    locks: createLockTable().locksFor('tab'),
    bus: null,
  })
  const { id } = await runs.start('add-work', rest as AddWorkInput)
  const end = await runs.wait(id, { ended: true })
  see('done')
  runs.close()
  const { result, droppedImages } = resultOf(end)
  return { result, steps, dropped: droppedImages }
}

function link(name: string, over: Partial<AddWorkDeps> = {}, copyOnly = false) {
  const rec = recordings[name]!
  const h = harness(rec, over)
  return { h, rec, done: run({ source: 'link', clipId: 'clip-1', url: rec.url, copyOnly, deps: h.deps }) }
}

/* ------------------------------------------------------------------ links, recorded */

{
  const { h, rec, done } = link('page-ok')
  const { result, steps } = await done
  assert.equal(result, 'saved')
  assert.deepEqual(steps, ['fetching', 'reading', 'savingCopy', 'done'], 'a link steps Fetching · Reading · Saving a copy')
  assert.equal(h.writes.length, 1)
  const { text, copy, image, file } = h.writes[0]!.fields
  assert.equal(text.title, rec.response.title)
  assert.equal(text.outlet, 'NASA', 'og:site_name')
  assert.equal(text.kind, 'page')
  assert.equal(text.savedAt, NOW, 'a copy says when it was taken (0199)')
  assert.equal(text.datePublished, undefined, 'no date on the page, none invented')
  assert.equal(copy, rec.response.html)
  assert.equal(image, undefined, 'the og:image was over the cap on the server, so none came back')
  assert.equal(file, undefined)
  assert.ok(!('role' in text) && !('note' in text), 'Role and Note are never fetched (0197)')
}

{
  const { h, done } = link('page-unreadable')
  assert.equal((await done).result, 'unreadable')
  const { text, copy } = h.writes[0]!.fields
  assert.deepEqual(text, { kind: 'page', outlet: 'nytimes.com' }, 'the facts it could read, and no savedAt')
  assert.equal(copy, undefined)
}

/* A listed platform the probe can't read arrives with its icon, kept square (0318). */
function onHost(name: string, url: string): Recording {
  const rec = recordings[name]!
  return { ...rec, url, response: { ...rec.response, outlet: new URL(url).hostname.replace(/^www\./, '') } }
}

{
  const rec = onHost('page-unreadable', 'https://www.linkedin.com/in/someone')
  const h = harness(rec)
  const { result } = await run({ source: 'link', clipId: 'clip-1', url: rec.url, deps: h.deps })
  assert.equal(result, 'unreadable')
  assert.deepEqual(h.writes[0]!.fields, {
    text: { kind: 'page', outlet: 'linkedin.com', width: '512', height: '512' },
    image: 'data:image/png;base64,CQkJCQ==',
  }, 'an unreadable LinkedIn profile arrives with LinkedIn’s icon instead of initials')
}

{
  const rec = onHost('page-unreadable', 'https://www.linkedin.com/in/someone')
  const h = harness(rec, { platformIcon: async () => { throw new Error('no canvas') } })
  await run({ source: 'link', clipId: 'clip-1', url: rec.url, deps: h.deps })
  assert.deepEqual(h.writes[0]!.fields, { text: { kind: 'page', outlet: 'linkedin.com' } }, 'an icon that fails to draw leaves initials')
}

{
  const rec = onHost('page-unreadable', 'https://www.linkedin.com/in/someone')
  const h = harness(rec)
  await run({ source: 'link', clipId: 'clip-1', url: rec.url, copyOnly: true, deps: h.deps })
  assert.deepEqual(h.writes[0]!.fields, { text: {} }, 'Take copy again never swaps the image for an icon')
}

{
  const rec = onHost('page-gone', 'https://github.com/someone/gone')
  const h = harness(rec)
  await run({ source: 'link', clipId: 'clip-1', url: rec.url, deps: h.deps })
  assert.equal(h.writes[0]!.fields.image, undefined, 'a page that is gone gets no icon')
}

{
  const rec = onHost('page-ok', 'https://someone.medium.com/a-post')
  const h = harness(rec)
  await run({ source: 'link', clipId: 'clip-1', url: rec.url, deps: h.deps })
  const { image, text } = h.writes[0]!.fields
  // This page names no og:image, so 0266's default is initials; the probe never reaches for the icon.
  assert.equal(image, undefined, 'a listed page that can be read keeps 0266’s default')
  assert.equal(text.width, undefined)
}

{
  const { h, done } = link('page-gone')
  assert.equal((await done).result, 'gone')
  assert.deepEqual(h.writes[0]!.fields, { text: { kind: 'page', outlet: 'example.com' } })
}

{
  const { h, done } = link('image')
  assert.equal((await done).result, 'saved')
  const { text, image, file } = h.writes[0]!.fields
  assert.equal(text.kind, 'image')
  assert.match(image ?? '', /^data:image\/png;base64,/, 'a fetched photo is the image, as a data URL')
  assert.equal(file, undefined)
  assert.equal(text.width, '72')
  assert.equal(text.height, '48')
  assert.equal(text.savedAt, NOW, 'a fetched file is a copy we took')
}

{
  const { h, done } = link('document')
  assert.equal((await done).result, 'saved')
  const { text, file } = h.writes[0]!.fields
  assert.equal(text.kind, 'document')
  assert.ok(file instanceof File)
  assert.equal(file.name, 'dummy.pdf')
  assert.equal(file.type, 'application/pdf')
  assert.equal(file.size, 13264)
}

{
  const { h, done } = link('audio-too-large')
  assert.equal((await done).result, 'tooLarge', 'an 8.9 MB mp3 came back by size only')
  assert.deepEqual(h.writes[0]!.fields, { text: { kind: 'audio', outlet: 'soundhelix.com' } })
  assert.deepEqual(h.fetched, [])
}

{
  const { h, rec, done } = link('video-player')
  assert.equal((await done).result, 'linkOnly', 'a player page is a link only (0199)')
  const { text, image, copy } = h.writes[0]!.fields
  assert.equal(text.kind, 'video')
  assert.equal(text.outlet, 'YouTube')
  assert.equal(text.title, rec.response.title)
  assert.equal(text.savedAt, undefined)
  assert.equal(copy, undefined)
  assert.match(image ?? '', /^data:image\/png;base64,/, 'the poster is ours (0198)')
}

{
  // The client holds the cap too: a file the server kept that is over this client's cap.
  const { h, done } = link('document', { maxFileBytes: 1000 })
  assert.equal((await done).result, 'tooLarge')
  assert.equal(h.writes[0]!.fields.file, undefined)
}

{
  const { h, done } = link('page-ok', { trimCopy: (html) => ({ html: html.slice(0, 10), dropped: 2 }) })
  const { dropped } = await done
  assert.equal(dropped, 2, 'images left out of the copy are counted for the sheet')
  assert.equal(h.writes[0]!.fields.copy?.length, 10)
}

{
  const { h, done } = link('video-player', {
    fetchMedia: async () => {
      throw new Error('proxy expired')
    },
  })
  assert.equal((await done).result, 'linkOnly', 'a poster that fails to load leaves the initials')
  assert.equal(h.writes[0]!.fields.image, undefined)
}

{
  // A site (0210), as resolve returns one: no html, no date, the host as outlet, its icon saved.
  const icon = { contentType: 'image/png', base64: Buffer.from('icon').toString('base64') }
  const rec: Recording = {
    url: 'https://permapress.xyz/',
    response: { state: 'ok', kind: 'site', title: 'PermaPress', outlet: 'permapress.xyz', imageUrl: '/m/icon', iconSize: 512 },
    media: { '/m/icon': icon },
  }
  const h = harness(rec)
  const { result } = await run({ source: 'link', clipId: 'clip-1', url: rec.url, copyOnly: false, deps: h.deps })
  assert.equal(result, 'linkOnly', 'a site saves no copy')
  const { text, image, copy } = h.writes[0]!.fields
  assert.deepEqual(text, { kind: 'site', title: 'PermaPress', outlet: 'permapress.xyz', width: '512', height: '512' })
  assert.equal(copy, undefined)
  assert.match(image ?? '', /^data:image\/png;base64,/)

  // Its og:image covers the slot, so no size is stored for it.
  const og: Recording = { ...rec, response: { ...rec.response, iconSize: undefined } }
  const h2 = harness(og)
  await run({ source: 'link', clipId: 'clip-1', url: og.url, copyOnly: false, deps: h2.deps })
  assert.equal(h2.writes[0]!.fields.text.width, undefined)
}

/* ------------------------------------------------------------------ Take copy again */

{
  const { h, rec, done } = link('page-ok', {}, true)
  assert.equal((await done).result, 'saved')
  assert.deepEqual(
    h.writes[0]!.fields,
    { text: { savedAt: NOW }, copy: rec.response.html },
    'only the copy and its date; the author’s title, outlet and kind stay',
  )
}

{
  const { h, done } = link('image', {}, true)
  await done
  const { text, image } = h.writes[0]!.fields
  assert.deepEqual(text, { savedAt: NOW })
  assert.ok(image, 'a photo’s image is its copy')
}

{
  const { h, done } = link('page-unreadable', {}, true)
  assert.equal((await done).result, 'unreadable')
  assert.deepEqual(h.writes[0]!.fields, { text: {} }, 'nothing of the author’s is overwritten')
}

/* ------------------------------------------------------------------ failures */

{
  const h = harness(null)
  const { result, steps } = await run({ source: 'link', clipId: 'c', url: 'https://a.example/x', deps: h.deps })
  assert.equal(result, 'signedOut')
  assert.deepEqual(steps, ['fetching', 'done'])
  assert.equal(h.writes.length, 0)
}

{
  const h = harness(recordings['page-ok']!, {
    resolve: async () => {
      throw new Error('502')
    },
  })
  assert.equal((await run({ source: 'link', clipId: 'c', url: 'https://a.example/x', deps: h.deps })).result, 'failed')
  assert.equal(h.writes.length, 0)
}

{
  const h = harness(recordings['page-ok']!, {
    write: async () => {
      throw new Error('db')
    },
  })
  assert.equal((await run({ source: 'link', clipId: 'c', url: 'https://a.example/x', deps: h.deps })).result, 'failed')
}

/* ------------------------------------------------------------------ dropped files */

{
  const h = harness(null)
  const png = Buffer.from(recordings.image!.media[recordings.image!.response.fileUrl!]!.base64, 'base64')
  const photo = new File([png], 'harbour_at-dawn.png', { type: 'image/png' })
  const { result, steps } = await run({ source: 'file', clipId: 'c', file: photo, kind: 'image', deps: h.deps })
  assert.equal(result, 'kept')
  assert.deepEqual(steps, ['readingFile', 'done'], 'a file steps Reading file · Kept')
  const { text, image, file } = h.writes[0]!.fields
  assert.deepEqual(text, { kind: 'image', width: '72', height: '48' }, 'no savedAt: a dropped file is the author’s')
  assert.match(image ?? '', /^data:image\/png;base64,/)
  assert.equal(file, undefined)
}

{
  const h = harness(null)
  const mp3 = new File([new Uint8Array(64)], 'ep12.mp3', { type: 'audio/mpeg' })
  assert.equal((await run({ source: 'file', clipId: 'c', file: mp3, kind: 'audio', deps: h.deps })).result, 'kept')
  const { text, file } = h.writes[0]!.fields
  assert.equal(file?.name, mp3.name, 'the journal keeps the file')
  assert.equal(file?.size, mp3.size)
  assert.equal(text.duration, '12:41', 'duration is Text, m:ss')
}

/* ------------------------------------------------------------------ helpers */

assert.equal(dateOnly('2025-06-03T23:30:00-04:00'), '2025-06-03', 'the page’s own day')
assert.equal(dateOnly('2003-11-13T18:08:55Z'), '2003-11-13')
assert.equal(dateOnly('Tue, 03 Jun 2025 08:00:00 GMT'), '2025-06-03')
assert.equal(dateOnly('soon'), undefined)
assert.equal(dateOnly(undefined), undefined)

/* ------------------------------------------------------------------ an interrupted run */

{
  const rec = recordings['page-ok']!
  const cases = await crashMatrix<AddWorkInput>({
    definition: (ledger) => {
      const { deps } = harness(rec)
      return createAddWorkRun({
        ...deps,
        write: async (clipId) => ledger.hit('save', clipId),
      })
    },
    input: { source: 'link', clipId: 'clip-1', url: rec.url },
    resources: { seed: () => true },
  })
  assert.ok(cases.length >= 12, 'every step of a link is crashed before and after each write')
}

{
  const file = new File(['bytes'], 'photo.png', { type: 'image/png' })
  await crashMatrix<AddWorkInput>({
    definition: () => createAddWorkRun(harness(null).deps),
    input: { source: 'file', clipId: 'clip-1', file, kind: 'image' },
    resources: { seed: () => true },
  })
}

{
  // A row's title starts as the link's slug, so an empty field can't be the test for an edit.
  const write: ClipWrite = { text: { title: 'From the page', outlet: 'NASA', savedAt: NOW }, copy: '<p>new</p>' }
  const before = { text: { title: 'slug-title' } }
  const untouched = keepEdits(write, before, before)
  assert.deepEqual(untouched, write, 'nothing moved, so all of it lands')
  const edited = keepEdits(write, before, { text: { title: 'The author’s title' } })
  assert.equal(edited.text.title, undefined, 'an edit made while the run was going stays')
  assert.equal(edited.text.outlet, 'NASA', 'the rest still lands')
  const repeated = keepEdits(write, before, { text: { title: 'From the page' } })
  assert.equal(repeated.text.title, 'From the page', 'a save cut off halfway repeats on its own value')
  assert.equal(keepEdits(write, before, { ...before, copy: '<p>theirs</p>' }).copy, undefined)
  const file = new File(['x'], 'a.pdf')
  assert.equal(keepEdits({ text: {}, file }, {  text: {} }, { text: {}, file: 'stored/a.pdf' }).file, undefined)
}

{
  // A run saved on one load and resumed on the next opens no sign-in, and ends as a signed-out add.
  const prompts: boolean[] = []
  const h = harness(recordings['page-ok']!, {
    resolve: async (_url, { prompt }) => {
      prompts.push(prompt)
      if (prompt) throw new Error('the tab closed')
      return null
    },
  })
  const store = memoryStore()
  const runs = createRuns({
    store,
    definitions: [createAddWorkRun(h.deps)],
    resources: { seed: () => true },
    locks: createLockTable().locksFor('tab'),
    bus: null,
  })
  const { id } = await runs.start('add-work', { source: 'link', clipId: 'c', url: 'https://a.example/x' })
  await runs.wait(id, { ended: true })
  await runs.retry(id)
  await runs.settled()
  const found = await runs.get(id)
  runs.close()
  assert.deepEqual(prompts, [true, false])
  assert.equal(resultOf(found!.run).result, 'signedOut')
}

assert.equal(STEP_WORDS.fetching, 'Fetching')
assert.equal(STEP_WORDS.savingCopy, 'Saving a copy')
assert.equal(STEP_WORDS.readingFile, 'Reading file')

assert.equal(PORTFOLIO_FILE_MAX_BYTES, 1024 * 1024, 'the cap until seed-publish-large-files.md’s rerun reports')
assert.equal(fileCapLabel(), '1 MB')
assert.equal(fileCapLabel(5 * 1024 * 1024), '5 MB')

assert.equal(kindForFile({ type: 'image/jpeg', name: 'a.jpg' }), 'image')
assert.equal(kindForFile({ type: 'application/pdf', name: 'a.pdf' }), 'document')
assert.equal(kindForFile({ type: '', name: 'Print.PDF' }), 'document')
assert.equal(kindForFile({ type: 'audio/mpeg', name: 'a.mp3' }), 'audio')
assert.equal(kindForFile({ type: '', name: 'ep.m4a' }), 'audio')
assert.equal(kindForFile({ type: 'video/mp4', name: 'a.mp4' }), null, 'video files are not kept yet')
assert.equal(kindForFile({ type: 'text/plain', name: 'notes.txt' }), null)

assert.equal(titleFromFileName('tidewater_pensions-final.pdf'), 'Tidewater pensions final')
assert.equal(titleFromFileName('IMG_2041.JPG'), 'IMG 2041')

{
  const files = [
    { name: 'a.jpg', type: 'image/jpeg', size: 10 },
    { name: 'b.pdf', type: 'application/pdf', size: PORTFOLIO_FILE_MAX_BYTES + 1 },
    { name: 'c.txt', type: 'text/plain', size: 10 },
    { name: 'd.mp3', type: 'audio/mpeg', size: PORTFOLIO_FILE_MAX_BYTES },
  ]
  const parsed = parseDroppedFiles(files)
  assert.deepEqual(
    parsed.files.map((f) => [f.file.name, f.kind]),
    [
      ['a.jpg', 'image'],
      ['d.mp3', 'audio'],
    ],
    'the cap is inclusive',
  )
  assert.deepEqual(parsed.tooLarge.map((f) => f.name), ['b.pdf'])
  assert.deepEqual(parsed.notWork.map((f) => f.name), ['c.txt'])
  assert.equal(
    refusedFilesSentence(parsed),
    'Not added: one file is over 1 MB, the largest a clip can keep for now; one file isn’t a photo, PDF or audio.',
  )
  assert.equal(refusedFilesSentence(parseDroppedFiles([files[0]!])), null)
}

/* ------------------------------------------------------------------ Change image (0266) */

{
  const candidate = (source: PortfolioImageCandidate['source'], width: number, height = width): PortfolioImageCandidate => ({
    imageUrl: `/api/auto-publish/resolve-media/${source}`,
    source,
    icon: source === 'manifest' || source === 'apple-touch-icon' || source === 'fluid-icon',
    width,
    height,
  })
  const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' })

  // A GitHub profile: picking the fluid-icon keeps it square at its edge, so the card contains it.
  const logo = await readPickedImage({ candidate: candidate('fluid-icon', 512), blob: png }, 'site')
  assert.deepEqual(logo.text, { width: '512', height: '512' })
  assert.equal(logo.image, 'data:image/png;base64,iVBORw==')

  // The avatar is square too, but not an icon: its size is cleared so the card crops it as before.
  const avatar = await readPickedImage({ candidate: candidate('og:image', 460), blob: png }, 'site')
  assert.deepEqual(avatar.text, { width: '', height: '' })

  // An image clip's size is its file's, and *No image* writes no image.
  assert.deepEqual((await readPickedImage({ candidate: candidate('body', 800, 600), blob: png }, 'image')).text, {})
  assert.deepEqual(await readPickedImage(null, 'site'), { text: { width: '', height: '' } })

  assert.equal(probeChoiceIndex([candidate('fluid-icon', 512), candidate('og:image', 460)], 'site'), 1)
  assert.equal(probeChoiceIndex([candidate('fluid-icon', 512), candidate('manifest', 512)], 'site'), 1)
  assert.equal(probeChoiceIndex([candidate('apple-touch-icon', 180)], 'site'), 0)
  assert.equal(probeChoiceIndex([candidate('apple-touch-icon', 180)], 'page'), -1, 'only a site falls back to its icon')
  assert.equal(probeChoiceIndex([candidate('body', 800)], 'site'), -1)
}

console.log('test-add-portfolio-work: ok')
