/**
 * Read-back for the Portfolio build's Phase 0 checks ("Spec: Portfolio — sections, clips and saved copies"). The app's
 * dev page `/dev/portfolio-checks` prints the exact command for each check.
 *
 *   cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts \
 *     --portfolio 0x… --section 0x… --clips 0xC,0xA,0xB --title 0xA="A edited" --name "Work · reordered"
 *   cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts \
 *     --post 0x… --html-bytes 412000 --audio-bytes 41943084
 *   cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts --expect '{"portfolio":"0x…",…}'
 *   cd apps/reader && CHAIN=twin bun scripts/check-portfolio-seed.ts --pinned '{"portfolio":"0x…","clip":"0x…",…}'
 *
 * `--expect` is the whole-portfolio check: a JSON `PortfolioExpect` (below) that the dev page builds
 * from what the device holds. It checks sections and their clips in order, Featured, each clip's
 * text fields, its saved copy (hydrated, no `data:` images left), its image and file sizes (fetched, unhydrated), removed
 * clips (out of every list, still on EAS), and with `since` that one Publish carried every change.
 *
 * `--pinned` is the pinned-post check (9): a JSON `PinnedExpect` (below). It reads the clip's `post`
 * and `postVersion`, then the portfolio through the site's own `portfolioListing`, and checks the
 * card prints the pinned version's title.
 *
 * Reads through the site's own query setup (src/lib/query.ts), with the query cache off, so a rerun
 * after a publish sees what EAS has now. `CHAIN=twin` points it at seed-protocol's local twin from
 * `.twin/twin.json` (or `SEED_TWIN_JSON`); without it, the site's chain env applies.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '../../..')

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

if ((process.env.CHAIN ?? '').toLowerCase() === 'twin') {
  const file = process.env.SEED_TWIN_JSON ?? join(repoRoot, '../seed-protocol/.twin/twin.json')
  if (!existsSync(file)) {
    console.error(`CHAIN=twin, but ${file} doesn't exist. Run \`bun run twin:up\` in seed-protocol, or set SEED_TWIN_JSON.`)
    process.exit(2)
  }
  const twin = JSON.parse(readFileSync(file, 'utf8')) as { chainId: number; rpcUrl: string; easGraphqlUrl: string }
  const loopback = (u: string) => u.replace('//localhost', '//127.0.0.1').replace(/\/$/, '')
  process.env.PUBLIC_CHAIN = 'twin'
  process.env.PUBLIC_CHAIN_ID = String(twin.chainId)
  process.env.PUBLIC_CHAIN_RPC_URL = loopback(twin.rpcUrl)
  process.env.PUBLIC_CHAIN_EAS_GRAPHQL_URL = loopback(twin.easGraphqlUrl)
}

// After the env is set: query.ts reads the chain at import.
const { ensureQuery } = await import('../src/lib/query')
const { getSeed, getSeeds } = await import('@seedprotocol/query')
const { relationUids, mediaUrl } = await import('@permapress/imprint')
await ensureQuery()

const read = (uid: string, include: 'data' | 'data+changelog' = 'data') =>
  getSeed(uid, { cache: false, include, changelog: { granularity: 'property' } })

/**
 * Fetches a stored body and counts its bytes. The arweave.net gateway answers HEAD with 200 and no
 * Content-Length, so a HEAD can't tell a stored file from an empty one.
 */
async function fetchBytes(url: string): Promise<{ status: number; ok: boolean; len: number }> {
  const res = await fetch(url)
  let len = 0
  if (res.body) for await (const chunk of res.body) len += chunk.byteLength
  return { status: res.status, ok: res.ok, len }
}

const results: string[] = []
const pass = (ok: boolean, line: string) => results.push(`${ok ? 'PASS' : 'FAIL'}  ${line}`)
const note = (line: string) => results.push(`      ${line}`)

const portfolioUid = arg('portfolio')
if (portfolioUid) {
  const p = await read(portfolioUid)
  if (!p) {
    pass(false, `portfolio ${portfolioUid} not found on EAS (revoked, wrong chain, or not indexed yet)`)
  } else {
    const raw = (p.data as Record<string, unknown>).sections
    note(`portfolio "${String((p.data as Record<string, unknown>).name ?? '')}" version ${p.versionUid}`)
    note(`sections as query returns them: ${Array.isArray(raw) ? `array of ${typeof raw[0]}` : typeof raw}`)
    const sectionUid = arg('section')
    if (sectionUid) {
      pass(
        relationUids(raw).some((u) => u.toLowerCase() === sectionUid.toLowerCase()),
        `portfolio lists section ${sectionUid}`,
      )
    }
  }
}

const sectionUid = arg('section')
if (sectionUid) {
  const s = await read(sectionUid, 'data+changelog')
  if (!s) {
    pass(false, `section ${sectionUid} not found on EAS`)
  } else {
    const data = s.data as Record<string, unknown>
    const got = relationUids(data.clips)
    const name = arg('name')
    if (name != null) pass(String(data.name ?? '') === name, `section reads "${String(data.name ?? '')}" (expected "${name}")`)
    const expected = (arg('clips') ?? '').split(',').filter(Boolean)
    if (expected.length) {
      const same = expected.length === got.length && expected.every((u, i) => u.toLowerCase() === got[i]?.toLowerCase())
      pass(same, `clip order on EAS is the order published (${got.length} clips)`)
      if (!same) {
        note(`expected ${expected.join(', ')}`)
        note(`got      ${got.join(', ')}`)
      }
    }
    const clipEvents = (s.changelog ?? []).filter((e) => e.type === 'property' && /clip/i.test(e.property))
    note(`attestations of the clips list: ${clipEvents.length}${clipEvents.length ? ` (${clipEvents.map((e) => new Date(e.at * 1000).toISOString().slice(11, 19)).join(', ')})` : ''}`)
    for (const [i, uid] of got.entries()) {
      const c = await read(uid)
      note(`clip ${i + 1} ${uid}: "${String((c?.data as Record<string, unknown> | undefined)?.title ?? '(not found)')}"`)
    }
  }
}

const titleArg = arg('title')
if (titleArg) {
  const m = /^(0x[0-9a-fA-F]+)=(.*)$/.exec(titleArg)
  if (m) {
    const c = await read(m[1])
    const title = String((c?.data as Record<string, unknown> | undefined)?.title ?? '')
    pass(title === m[2], `clip ${m[1]} reads "${title}" (expected "${m[2]}")`)
  }
}

const postUid = arg('post')
if (postUid) {
  const p = await read(postUid)
  if (!p) {
    pass(false, `post ${postUid} not found on EAS`)
  } else {
    const data = p.data as Record<string, unknown>
    const html = typeof data.html === 'string' ? data.html : ''
    const htmlBytes = Number(arg('html-bytes') ?? 0)
    const imgs = (html.match(/<img\b/g) ?? []).length
    pass(html.length > 0, `html hydrated: ${Buffer.byteLength(html)} bytes, ${imgs} <img> (saved ${htmlBytes} bytes)`)
    if (/data:image\//.test(html)) note('html still holds data: images (expected: materialized to Arweave)')
    const audioUrl = mediaUrl(data.audio)
    note(`audio value: ${JSON.stringify(data.audio)?.slice(0, 160)}`)
    if (!audioUrl) {
      pass(false, 'audio has no fetchable URL')
    } else {
      try {
        const { status, ok, len } = await fetchBytes(audioUrl)
        const want = Number(arg('audio-bytes') ?? 0)
        pass(ok && (!want || len === want), `audio ${status} at ${audioUrl}: ${len} bytes${want ? ` (saved ${want})` : ''}`)
      } catch (e) {
        pass(false, `audio fetch failed at ${audioUrl}: ${(e as Error).message}`)
      }
    }
  }
}

/* ------------------------------------------------------------------ --expect: the whole portfolio */

type ClipExpect = {
  /** Text properties as the device holds them. */
  fields?: Record<string, string>
  /** `<img>` count in the saved copy. */
  copyImages?: number
  imageBytes?: number
  fileBytes?: number
}
type PortfolioExpect = {
  portfolio: string
  name?: string
  sections: Array<{ uid: string; name?: string; order?: string; layout?: string; clips: string[] }>
  featured: string[]
  clips: Record<string, ClipExpect>
  /** Clips removed from the portfolio after they were published: in no list, still on EAS. */
  removed?: string[]
  /** Unix seconds. Every uid in `changed` has an attestation at or after it, close together. */
  since?: number
  changed?: string[]
}

/** The span within which one Publish's runs land: the children, one after another, then the portfolio. */
const ONE_PUBLISH_SECONDS = 15 * 60

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((u, i) => u.toLowerCase() === b[i]?.toLowerCase())
const short = (uid: string) => `${uid.slice(0, 10)}…`
const text = (v: unknown) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v))

async function storedBytes(label: string, value: unknown, want: number | undefined): Promise<void> {
  const url = mediaUrl(value)
  if (!url) {
    pass(false, `${label} has no fetchable URL (value ${JSON.stringify(value)?.slice(0, 120)})`)
    return
  }
  try {
    const { status, ok, len } = await fetchBytes(url)
    pass(ok && (!want || len === want), `${label} ${status}: ${len} bytes${want ? ` (saved ${want})` : ''}`)
  } catch (e) {
    pass(false, `${label} fetch failed at ${url}: ${(e as Error).message}`)
  }
}

const expectArg = arg('expect')
if (expectArg) {
  let want: PortfolioExpect | null = null
  try {
    want = JSON.parse(expectArg) as PortfolioExpect
  } catch (e) {
    console.error(`--expect isn't JSON: ${(e as Error).message}`)
    process.exit(2)
  }
  if (!want?.portfolio || !Array.isArray(want.sections) || !Array.isArray(want.featured) || !want.clips) {
    console.error('--expect needs portfolio, sections, featured and clips. Copy it from /dev/portfolio-checks.')
    process.exit(2)
  }
  const p = await read(want.portfolio)
  if (!p) {
    pass(false, `portfolio ${want.portfolio} not found on EAS (revoked, wrong chain, or not indexed yet)`)
  } else {
    const data = p.data as Record<string, unknown>
    note(`portfolio "${text(data.name)}" version ${p.versionUid}`)
    if (want.name != null) pass(text(data.name) === want.name, `portfolio name "${text(data.name)}" (expected "${want.name}")`)
    const sections = relationUids(data.sections)
    pass(same(sections, want.sections.map((s) => s.uid)), `sections in order (${sections.length})`)
    if (!same(sections, want.sections.map((s) => s.uid))) {
      note(`expected ${want.sections.map((s) => s.uid).join(', ')}`)
      note(`got      ${sections.join(', ')}`)
    }
    const featured = relationUids(data.featured)
    pass(same(featured, want.featured), `Featured: ${featured.length ? featured.map(short).join(', ') : 'none'} (expected ${want.featured.length ? want.featured.map(short).join(', ') : 'none'})`)

    const listed = new Set(featured.map((u) => u.toLowerCase()))
    for (const ws of want.sections) {
      const s = await read(ws.uid)
      if (!s) {
        pass(false, `section ${ws.uid} not found on EAS`)
        continue
      }
      const sd = s.data as Record<string, unknown>
      const label = `section "${text(sd.name)}"`
      for (const key of ['name', 'order', 'layout'] as const) {
        if (ws[key] != null) pass(text(sd[key]) === ws[key], `${label} ${key} "${text(sd[key])}" (expected "${ws[key]}")`)
      }
      const clips = relationUids(sd.clips)
      clips.forEach((u) => listed.add(u.toLowerCase()))
      pass(same(clips, ws.clips), `${label} clips in order (${clips.length})`)
      if (!same(clips, ws.clips)) {
        note(`expected ${ws.clips.join(', ')}`)
        note(`got      ${clips.join(', ')}`)
      }
    }

    for (const [uid, wc] of Object.entries(want.clips)) {
      const c = await read(uid)
      if (!c) {
        pass(false, `clip ${uid} not found on EAS`)
        continue
      }
      const cd = c.data as Record<string, unknown>
      const label = `clip "${text(cd.title)}" ${short(uid)}`
      const fields = Object.entries(wc.fields ?? {})
      const wrong = fields.filter(([k, v]) => text(cd[k]) !== v)
      pass(!wrong.length, `${label}: ${fields.length} fields as saved`)
      for (const [k, v] of wrong) note(`${k}: got "${text(cd[k])}", expected "${v}"`)
      if (wc.copyImages != null) {
        const html = typeof cd.copy === 'string' ? cd.copy : ''
        const imgs = (html.match(/<img\b/g) ?? []).length
        pass(html.length > 0 && imgs === wc.copyImages, `${label} copy hydrated: ${Buffer.byteLength(html)} bytes, ${imgs} <img> (expected ${wc.copyImages})`)
        pass(!/src=["']?data:/i.test(html), `${label} copy has no data: images left (materialized)`)
        if (!html) note(`copy value: ${JSON.stringify(cd.copy)?.slice(0, 160)}`)
      }
      if (wc.imageBytes != null || wc.fileBytes != null) {
        // Unhydrated, as the site reads clips: hydrated, query inlines a small text-like file (a PDF)
        // as its content, which has no URL.
        const media = ((await getSeed(uid, { cache: false, hydrateStorage: false }))?.data ?? {}) as Record<string, unknown>
        if (wc.imageBytes != null) await storedBytes(`${label} image`, media.image, wc.imageBytes || undefined)
        if (wc.fileBytes != null) await storedBytes(`${label} file`, media.file, wc.fileBytes || undefined)
      }
    }

    for (const uid of want.removed ?? []) {
      pass(!listed.has(uid.toLowerCase()), `removed clip ${short(uid)} is in no section and not Featured`)
      const c = await read(uid)
      pass(!!c, `removed clip ${short(uid)} still reads from EAS${c ? ` as "${text((c.data as Record<string, unknown>).title)}"` : ' (not found: Unpublished, or not indexed)'}`)
    }

    if (want.since != null && want.changed?.length) {
      const latest: Array<[string, number]> = []
      for (const uid of want.changed) {
        const r = await getSeed(uid, { cache: false, include: 'changelog', changelog: { granularity: 'property', since: want.since } })
        const ats = (r?.changelog ?? []).map((e) => e.at)
        const name = text((r?.data as Record<string, unknown> | undefined)?.name ?? (r?.data as Record<string, unknown> | undefined)?.title)
        pass(ats.length > 0, `${name ? `"${name}" ` : ''}${short(uid)}: ${ats.length} attestations since ${new Date(want.since * 1000).toISOString().slice(11, 19)}`)
        if (ats.length) latest.push([uid, Math.max(...ats)])
      }
      if (latest.length === want.changed.length) {
        const times = latest.map(([, at]) => at)
        const span = Math.max(...times) - Math.min(...times)
        pass(span <= ONE_PUBLISH_SECONDS, `one Publish carried every change: last attestations within ${span} s of each other`)
        const portfolioAt = latest.find(([u]) => u.toLowerCase() === want!.portfolio.toLowerCase())?.[1]
        if (portfolioAt != null) {
          pass(times.every((t) => t <= portfolioAt), 'the portfolio attested last (its children ran first)')
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ --pinned: a post a clip pins */

type PinnedExpect = {
  portfolio: string
  clip: string
  post: string
  /** The version uid the clip pins. */
  version: string
  /** That version's title, as the device that pinned it holds it. */
  title: string
}

const pinnedArg = arg('pinned')
if (pinnedArg) {
  let want: PinnedExpect | null = null
  try {
    want = JSON.parse(pinnedArg) as PinnedExpect
  } catch (e) {
    console.error(`--pinned isn't JSON: ${(e as Error).message}`)
    process.exit(2)
  }
  if (!want?.portfolio || !want.clip || !want.post || !want.version) {
    console.error('--pinned needs portfolio, clip, post and version.')
    process.exit(2)
  }
  const { createListings, relationUid } = await import('@permapress/imprint')
  const { siteClaimsByIdentity, siteGetClaims, siteQueryBySchema } = await import('../src/lib/query')
  // The site's listing, with the query cache off so a rerun after a Publish sees EAS as it is now.
  const { portfolioListing } = createListings({
    queryBySchema: siteQueryBySchema,
    getSeeds: (uids, options) => getSeeds(uids, { ...options, cache: false }),
    getClaims: siteGetClaims,
    claimsByIdentity: siteClaimsByIdentity,
  })

  const clip = await read(want.clip)
  const clipData = (clip?.data ?? {}) as Record<string, unknown>
  pass(!!clip, `clip ${short(want.clip)} on EAS`)
  if (clip) {
    pass(
      (relationUid(clipData.post) ?? '').toLowerCase() === want.post.toLowerCase(),
      `clip names post ${short(want.post)} (reads ${text(clipData.post).slice(0, 70)})`,
    )
    pass(text(clipData.postVersion).toLowerCase() === want.version.toLowerCase(), `clip pins version ${short(want.version)}`)
    pass(text(clipData.kind) === 'post', `clip kind is post (reads "${text(clipData.kind)}")`)
    pass(!text(clipData.title), 'clip has no title of its own, so the card prints the pinned version’s')
  }

  const post = await read(want.post, 'data+changelog')
  if (!post) {
    pass(false, `post ${short(want.post)} not found on EAS`)
  } else {
    const versions = (post.changelog ?? []).filter((e) => e.type === 'version').map((e) => e.versionUid.toLowerCase())
    const at = versions.indexOf(want.version.toLowerCase())
    pass(at >= 0, `the post's changelog has the pinned version${at >= 0 ? ` (${at + 1} of ${versions.length})` : ''}`)
    const head = (post.versionUid ?? '').toLowerCase() === want.version.toLowerCase()
    note(
      head
        ? `the pin is the post's head version: "${text((post.data as Record<string, unknown>).title)}". A patch Publish of the post attests onto this version; the card reads it as of the clip's attestation (0211), so its title should stay.`
        : `the post has moved on: head is ${short(post.versionUid ?? '')} "${text((post.data as Record<string, unknown>).title)}"`,
    )
  }

  const portfolio = await read(want.portfolio)
  if (!portfolio) {
    pass(false, `portfolio ${short(want.portfolio)} not found on EAS`)
  } else {
    const listing = await portfolioListing(portfolio)
    const card = [...listing.featured, ...listing.sections.flatMap((s) => s.clips)].find(
      (c) => c.id.toLowerCase() === want!.clip.toLowerCase(),
    )
    pass(!!card, 'the public page lists the clip')
    if (card) {
      pass(!!card.post, card.post ? `the card reads the post (${card.post.href})` : 'the card reads no post: another wallet, or the version can’t be read, so it prints the clip’s own words')
      pass(card.post?.title === want.title, `the card prints the pinned version's title: "${card.post?.title ?? ''}" (pinned "${want.title}")`)
    }
  }
}

if (!portfolioUid && !sectionUid && !titleArg && !postUid && !expectArg && !pinnedArg) {
  console.error('Nothing to check. Copy a command from /dev/portfolio-checks.')
  process.exit(2)
}
console.log(results.join('\n'))
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
