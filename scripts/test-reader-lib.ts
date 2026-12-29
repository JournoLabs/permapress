/**
 * Unit tests for slug / accent / stripLeadingHead helpers.
 * Run: bun scripts/test-reader-lib.ts  (from repo root)
 * or:  cd apps/reader && bun ../../scripts/test-reader-lib.ts
 */
import assert from 'node:assert/strict'
import {
  formatSlugTrunc,
  parseSlugTrunc,
  slugify,
  uidTrunc,
  isSeedUid,
  pubAccentFromSeed,
  normalizeSeedUid,
  PUB_COLORS,
  NO_SEED_ACCENT,
  TOKEN_HEX,
  resolveAccent,
  ACCENT_UID,
  familyAccent,
  skipReservedHue,
  isReservedHue,
  stripLeadingHead,
  relationUids,
  publicationRelationKind,
  homePublication,
  sameAttester,
  publicationHostAddress,
  publicationPath,
  identityPath,
  identitySlug,
  postPath,
  publicPostUrl,
  hostAddress,
  formatSealDate,
  formatSealDateShort,
  mediaUrl,
  publicationCoverUrl,
  createListings,
  copySavedAt,
  formatClipDate,
  orderPortfolioClips,
  portfolioClipFacts,
  portfolioClipFromData,
  portfolioClipIsIcon,
  portfolioKindLabel,
  portfolioClipTitle,
  type ListedPin,
  type ListedSeed,
  type ListingsQuery,
} from '@permapress/imprint'
import { uniqueUids } from '../packages/imprint/src/seedData'
import { redirectCacheHeaders } from '../apps/reader/src/lib/cacheHeaders'
import { readFileSync } from 'node:fs'

const uid =
  '0xA56ACDACB2225BA3C99A68E6737F01AE58804208E9ED28D8637102A8D4A43491'

assert.equal(normalizeSeedUid(uid), uid.slice(2).toLowerCase())
assert.equal(uidTrunc(uid), 'a56acdac')
assert.equal(slugify('The Ledger'), 'the-ledger')
assert.equal(
  slugify("Humanity's Transition From Capital to Data"),
  'humanitys-transition-from-capital-to-data',
)
assert.equal(slugify('Humanity\u2019s Transition'), 'humanitys-transition')
assert.equal(slugify("Don't Look Away"), 'dont-look-away')
assert.equal(slugify("O'Brien on the Record"), 'obrien-on-the-record')
assert.equal(slugify('U.S.A. Today'), 'usa-today')
assert.equal(slugify('Dr. Smith Reports'), 'dr-smith-reports')
assert.equal(formatSlugTrunc('The Ledger', uid), 'the-ledger-a56acdac')

const parsed = parseSlugTrunc('the-ledger-a56acdac')
assert.ok(parsed)
assert.equal(parsed!.slug, 'the-ledger')
assert.equal(parsed!.trunc, 'a56acdac')
assert.equal(parseSlugTrunc('nobyphen'), null)
assert.equal(parseSlugTrunc('bad-zzzzzzzz'), null)

assert.ok(isSeedUid(uid))
assert.equal(isSeedUid('a56acdac'), false)
// One rule with Seed's isValidEasAttestationUid: the 0x is required and the zero uid is not one
assert.equal(isSeedUid(uid.slice(2)), false)
assert.equal(isSeedUid('0x' + '0'.repeat(64)), false)
assert.equal(isSeedUid('NULL'), false)

const accent = pubAccentFromSeed(uid)
assert.ok(PUB_COLORS.includes(accent as (typeof PUB_COLORS)[number]))
// Rename must not change colour — hash uid, not name
assert.equal(pubAccentFromSeed(uid), pubAccentFromSeed(uid.toUpperCase()))
// A sealed family draws the title's shade of it; `uid` or nothing draws the uid's colour (0216)
assert.equal(resolveAccent('publication', { seedUid: uid }), accent)
assert.equal(resolveAccent('publication', { seedUid: uid, accent: ACCENT_UID }), accent)
assert.equal(resolveAccent('publication', { seedUid: uid, accent: 'crimson' }), familyAccent(uid, 'crimson'))
// 0087's index and hex forms are gone: they draw the uid's colour, not the palette entry
assert.notEqual(accent, PUB_COLORS[2])
assert.equal(resolveAccent('publication', { seedUid: uid, accent: 2 }), accent)
assert.equal(resolveAccent('publication', { seedUid: uid, accent: PUB_COLORS[2] }), accent)
assert.equal(PUB_COLORS[4], '#3F5414')

assert.equal(isReservedHue(200), true)
assert.equal(isReservedHue(293), true)
assert.equal(isReservedHue(80), false)
assert.equal(isReservedHue(skipReservedHue(200)), false)
assert.equal(isReservedHue(skipReservedHue(293)), false)
assert.equal(skipReservedHue(80), 80)

// --- stripLeadingHead (0093) ---
const TITLE = 'The bond that built nothing'
const SUMMARY =
  'The county approved forty-one million dollars for a transit center that produced a retaining wall.'
const FEATURE = 'https://cdn.example.com/feature-lot-photo.jpg'
const PROSE = '<p>In 2019 the board voted.</p>'

{
  const html = `<h1>${TITLE}</h1>${PROSE}`
  const out = stripLeadingHead(html, { title: TITLE })
  assert.equal(out, PROSE)
}

{
  const html = `<figure><img src="${FEATURE}" alt=""></figure>${PROSE}`
  const out = stripLeadingHead(html, { featureImage: FEATURE })
  assert.equal(out, PROSE)
}

{
  const html = `<p>${SUMMARY}</p>${PROSE}`
  const out = stripLeadingHead(html, { summary: SUMMARY })
  assert.equal(out, PROSE)
}

{
  const html = `<h1>${TITLE}</h1><img src="${FEATURE}" alt="">${PROSE}`
  const out = stripLeadingHead(html, { title: TITLE, featureImage: FEATURE })
  assert.equal(out, PROSE)
}

{
  const html = `${PROSE}<h1>${TITLE}</h1>`
  const out = stripLeadingHead(html, { title: TITLE })
  assert.equal(out, html)
}

{
  const html = `${PROSE}<img src="${FEATURE}" alt=""><p>More.</p>`
  const out = stripLeadingHead(html, { featureImage: FEATURE })
  assert.equal(out, html)
}

{
  const html = `<img src="${FEATURE}" alt="">${PROSE}`
  const out = stripLeadingHead(html, { title: TITLE })
  assert.equal(out, html)
}

{
  const html = `<h1>${TITLE}</h1><p>${SUMMARY}</p><figure><img src="${FEATURE}"></figure>${PROSE}`
  const out = stripLeadingHead(html, {
    title: TITLE,
    summary: SUMMARY,
    featureImage: FEATURE,
  })
  assert.equal(out, PROSE)
}

{
  const html = `<img src="https://arweave.net/raw/OTHER_TX_ID_DIFFERENT_FROM_FEATURE_1234567890123" alt="">${PROSE}`
  const out = stripLeadingHead(html, {
    featureImage: 'https://arweave.net/MgNI3Hjne8k0rfSicrRhcIDxcmQNAYpj89_ZCAV7VvY',
  })
  assert.equal(out, PROSE)
}

{
  const html = `<h1>${TITLE}</h1><img src="https://arweave.net/raw/OTHER_TX_ID_DIFFERENT_FROM_FEATURE_1234567890123" alt="">${PROSE}`
  const out = stripLeadingHead(html, {
    title: TITLE,
    featureImage: 'https://arweave.net/MgNI3Hjne8k0rfSicrRhcIDxcmQNAYpj89_ZCAV7VvY',
  })
  assert.equal(out, PROSE)
}

// A first paragraph that only starts with the dek is prose, not its twin (P1-08).
{
  const html = '<p>First sentence. Second sentence.</p><p>Next</p>'
  const out = stripLeadingHead(html, { summary: 'First sentence.' })
  assert.equal(out, html)
}

// Nor is one that the dek only starts with.
{
  const html = `<p>The county approved</p>${PROSE}`
  const out = stripLeadingHead(html, { summary: SUMMARY })
  assert.equal(out, html)
}

// A heading that only starts with the title stays.
{
  const html = `<h2>${TITLE}: the audit</h2>${PROSE}`
  const out = stripLeadingHead(html, { title: TITLE })
  assert.equal(out, html)
}

// A leading empty paragraph neither matches the dek nor shifts the match onto the next one.
{
  const html = '<p></p><p>First sentence. Second sentence.</p><p>Next</p>'
  const out = stripLeadingHead(html, { summary: 'First sentence.' })
  assert.equal(out, html)
}

// An empty element is passed over: the twin after it is still stripped, and the empty one stays.
{
  const html = `<p></p><h1>${TITLE}</h1><p> </p><p>${SUMMARY}</p>${PROSE}`
  const out = stripLeadingHead(html, { title: TITLE, summary: SUMMARY })
  assert.equal(out, `<p></p><p> </p>${PROSE}`)
}

// Equality is on normalised text: surrounding whitespace and curly quotes still match.
{
  const html = `<p>  It’s the dek.\n</p>${PROSE}`
  const out = stripLeadingHead(html, { summary: "It's the dek." })
  assert.equal(out, PROSE)
}

// The spec's parser (parse5): malformed markup builds the tree a browser builds, so a heading a
// table foster-parents to the top is the leading twin; and a bare doctype no longer throws.
assert.equal(stripLeadingHead(`<table><h2>${TITLE}</h2></table>${PROSE}`, { title: TITLE }), `<table></table>${PROSE}`)
assert.equal(stripLeadingHead('<!DOCTYPE html>', { title: TITLE }), '<!DOCTYPE html>')

assert.deepEqual(relationUids('[]'), [])
assert.deepEqual(relationUids('["0xabc"]'), ['0xabc'])
assert.deepEqual(uniqueUids(['0xAbC', '0xabc', '0xdef']), ['0xAbC', '0xdef'])

const pubSeed = { seedUid: uid, data: { slug: 'the-ledger', name: 'The Ledger' } } as Parameters<
  typeof publicationPath
>[0]
assert.equal(publicationPath(pubSeed), '/the-ledger-a56acdac')
assert.equal(publicationHostAddress(pubSeed), 'permapress.xyz/the-ledger-a56acdac')

const postUid =
  '0xB67BDDBDC3336CB4D00B79F7848A12BF69915319F0FE39E9748213B9E5B54502'
const postSeed = {
  seedUid: postUid,
  data: { slug: 'the-bond', title: 'The bond that built nothing' },
} as Parameters<typeof postPath>[0]

// postPath (0101): host vs publication
assert.equal(postPath(postSeed), '/posts/the-bond-b67bddbd')
assert.equal(postPath(postSeed, null), '/posts/the-bond-b67bddbd')
assert.equal(
  postPath(postSeed, pubSeed),
  '/the-ledger-a56acdac/the-bond-b67bddbd',
)

// identityPath reads the name as identityName does, so a display_name-only identity's canonical
// path is not identity-{trunc}, which the site resolver would redirect to itself (P3-08)
const identityUid = '0x' + 'ab12cd34'.repeat(8)
for (const [data, path] of [
  [{ display_name: 'Jane Doe' }, '/identities/jane-doe-ab12cd34'],
  [{ displayName: 'Jane Doe', display_name: 'Other' }, '/identities/jane-doe-ab12cd34'],
  [{ name: 'Jane Doe' }, '/identities/jane-doe-ab12cd34'],
  [{ slug: 'jd', display_name: 'Jane Doe' }, '/identities/jd-ab12cd34'],
  [{}, '/identities/identity-ab12cd34'],
] as const) {
  assert.equal(identityPath({ seedUid: identityUid, data }), path)
  // The site resolver expects identitySlug; the canonical path's slug must match it.
  assert.equal(parseSlugTrunc(path.split('/').pop()!)?.slug, identitySlug(data))
}

// publicPostUrl (0182): no host, no link
assert.equal(publicPostUrl(postSeed, pubSeed, null), null)
assert.equal(
  publicPostUrl(postSeed, pubSeed, 'https://permapress.xyz/'),
  'https://permapress.xyz/the-ledger-a56acdac/the-bond-b67bddbd',
)
assert.equal(
  publicPostUrl(postSeed, null, 'http://localhost:4321'),
  'http://localhost:4321/posts/the-bond-b67bddbd',
)
assert.equal(
  hostAddress('https://permapress.xyz/posts/the-bond-b67bddbd'),
  'permapress.xyz/posts/the-bond-b67bddbd',
)

// publicationRelationKind (0101, 0132) — empty→host 301, other→404, claim→404, match→ok
const OWNER = '0xAbC0000000000000000000000000000000000001'
const STRANGER = '0x0000000000000000000000000000000000000bad'
const ledger = { seedUid: uid, attester: OWNER, data: {} }
const byOwner = (data: Record<string, unknown>) => ({ seedUid: postUid, attester: OWNER, data })
assert.equal(publicationRelationKind(byOwner({}), ledger), 'empty')
assert.equal(publicationRelationKind(byOwner({ publication: null }), ledger), 'empty')
assert.equal(publicationRelationKind(byOwner({ publication: uid }), ledger), 'match')
assert.equal(
  publicationRelationKind(byOwner({ publication: { seedUid: uid } }), ledger),
  'match',
)
assert.equal(publicationRelationKind(byOwner({ publication: postUid }), ledger), 'other')
// Attester case must not matter; the pointer alone is not membership.
assert.equal(
  publicationRelationKind({ ...byOwner({ publication: uid }), attester: OWNER.toLowerCase() }, ledger),
  'match',
)
assert.equal(
  publicationRelationKind({ ...byOwner({ publication: uid }), attester: STRANGER }, ledger),
  'claim',
)
// An attester we cannot read is not proof.
assert.equal(
  publicationRelationKind({ seedUid: postUid, data: { publication: uid } }, ledger),
  'claim',
)
assert.equal(
  publicationRelationKind(byOwner({ publication: uid }), { seedUid: uid, data: {} }),
  'claim',
)
assert.equal(sameAttester(OWNER, OWNER.toLowerCase()), true)
assert.equal(sameAttester(undefined, undefined), false)
assert.equal(sameAttester('', ''), false)

// homePublication (0132) — the title a post is in, else null
const pubs = new Map([[uid.toLowerCase(), ledger]])
assert.equal(homePublication(byOwner({ publication: uid }), pubs), ledger)
assert.equal(homePublication({ ...byOwner({ publication: uid }), attester: STRANGER }, pubs), null)
assert.equal(homePublication(byOwner({}), pubs), null)
assert.equal(homePublication(byOwner({ publication: postUid }), pubs), null)

const imageSeed = {
  storageTransactionId: 'cG5UIo5fDce9iSGz0aXUZNr37MQw-TpwRVeSbbqMYxY',
  arweaveUrl: 'https://arweave.net/cG5UIo5fDce9iSGz0aXUZNr37MQw-TpwRVeSbbqMYxY',
}
assert.equal(
  publicationCoverUrl({ image: imageSeed }),
  'https://arweave.net/cG5UIo5fDce9iSGz0aXUZNr37MQw-TpwRVeSbbqMYxY',
)
assert.equal(publicationCoverUrl({ coverImage: imageSeed }), publicationCoverUrl({ image: imageSeed }))
assert.equal(mediaUrl('blob:https://permapress.xyz/abc'), null)

assert.equal(
  formatSealDateShort(Date.UTC(2026, 2, 12, 12) / 1000),
  '12 Mar 2026',
)

// portfolioListing (Portfolio Phase 4) against hand-made query-shaped fixtures
type FixtureSeed = ListedSeed & { changelog?: { type: string; versionUid: string; after: Record<string, unknown> }[] }
const fx = JSON.parse(
  readFileSync(new URL('./fixtures/portfolio-listing.json', import.meta.url), 'utf8'),
) as { portfolio: FixtureSeed; seeds: FixtureSeed[] }
const fxSeeds = new Map(fx.seeds.map((s) => [s.seedUid.toLowerCase(), s]))
const noClaims: Pick<ListingsQuery, 'getClaims' | 'claimsByIdentity'> = {
  getClaims: async () => new Map(),
  claimsByIdentity: async () => [],
}
const getSeedsCalls: { uids: string[]; hydrate?: boolean; pins: Map<string, ListedPin> }[] = []
/** Query's `getSeeds` over fixtures; a pin's version comes from the fixture's changelog. */
const fakeGetSeeds =
  (source: (uid: string) => FixtureSeed | undefined): ListingsQuery['getSeeds'] =>
  async (uids, options) => {
    const pins = new Map([...(options?.pins ?? [])].map(([k, v]) => [k.toLowerCase(), v]))
    getSeedsCalls.push({ uids: uids.map((u) => u.toLowerCase()), hydrate: options?.hydrateStorage, pins })
    const out = new Map<string, ListedSeed>()
    for (const uid of uids) {
      const record = source(uid)
      if (!record) continue
      const pin = pins.get(uid.toLowerCase())
      if (!pin?.versionUid) {
        out.set(uid, record)
        continue
      }
      const entry = record.changelog?.find((e) => e.versionUid.toLowerCase() === pin.versionUid!.toLowerCase())
      if (entry) out.set(uid, { ...record, versionUid: entry.versionUid, data: { ...entry.after } })
    }
    return out
  }
const fxListings = createListings({
  ...noClaims,
  queryBySchema: async () => ({ items: [], hasMore: false }),
  getSeeds: fakeGetSeeds((uid) => fxSeeds.get(uid.toLowerCase())),
})
const listing = await fxListings.portfolioListing(fx.portfolio)
const clipId = (n: number) => `0xc00000000000000000000000000000000000000000000000000000000000000${n}`

// Sections in the portfolio's order; one attested by another wallet is left out.
assert.deepEqual(listing.sections.map((s) => s.name), ['Reporting', 'Photographs'])
assert.deepEqual(listing.sections.map((s) => s.view), ['list', 'gallery'])
// Date order: newest first, undated after; another wallet's clip is left out.
assert.deepEqual(listing.sections[0]!.clips.map((c) => c.id), [clipId(2), clipId(1), clipId(3)])
// Manual order is the list's.
assert.deepEqual(listing.sections[1]!.clips.map((c) => c.id), [clipId(4), clipId(1)])
// Featured in its order. The clips are one getSeeds, each uid once; then the pinned post's head,
// then its pinned version. Nothing is hydrated: no clip's saved copy, and no pinned post's body or
// its title's cover.
assert.deepEqual(listing.featured.map((c) => c.id), [clipId(2), clipId(5)])
const clipCalls = getSeedsCalls.filter((c) => c.uids.some((u) => u.startsWith('0xc')))
assert.equal(clipCalls.length, 1)
assert.equal(clipCalls[0]!.uids.length, 6)
assert.equal(new Set(clipCalls[0]!.uids).size, 6)
assert.equal(getSeedsCalls.length, 3)
assert.ok(getSeedsCalls.every((c) => c.hydrate === false))
// The pin is the clip's version as of the clip's attestation, in unix seconds (0211).
const postPin = getSeedsCalls[2]!.pins.get('0xd000000000000000000000000000000000000000000000000000000000000001')
assert.deepEqual(postPin, {
  versionUid: '0xd100000000000000000000000000000000000000000000000000000000000001',
  asOf: 1792000005,
})

const article = listing.sections[0]!.clips[1]!
assert.equal(article.kind, 'page')
assert.equal(article.imageUrl, 'https://arweave.net/cG5UIo5fDce9iSGz0aXUZNr37MQw-TpwRVeSbbqMYxY')
assert.equal(article.copySavedAt, '2026-10-17T09:00:00.000Z')
assert.deepEqual(portfolioClipFacts(article), ['The Harbor Ledger', '14 Jun 2024', 'Reporter'])
const episode = listing.featured[0]!
assert.equal(episode.fileUrl, 'https://arweave.net/dG5UIo5fDce9iSGz0aXUZNr37MQw-TpwRVeSbbqMYxY')
assert.deepEqual(portfolioClipFacts(episode), ['Northline Radio', 'Host', '38:12'])
const linkOnly = listing.sections[0]!.clips[2]!
assert.equal(linkOnly.copySavedAt, '')
assert.deepEqual(portfolioClipFacts(linkOnly), ['coastalreview.example'])
const photo = listing.sections[1]!.clips[0]!
assert.deepEqual(portfolioClipFacts(photo), ['4032 × 3024', '3 Nov 2025'])

// A site (0210): host · role · date, and the word Site. An unknown kind still reads as an Article.
const site = portfolioClipFromData('0xsite', {
  kind: 'site',
  url: 'https://www.permapress.xyz/',
  title: 'PermaPress',
  outlet: 'permapress.xyz',
  role: 'Founder',
})
assert.equal(portfolioKindLabel(site.kind), 'Site')
assert.deepEqual(portfolioClipFacts(site), ['permapress.xyz', 'Founder'], 'no date the product can observe')
assert.deepEqual(
  portfolioClipFacts({ ...site, datePublished: '2025-03-01' }),
  ['permapress.xyz', 'Founder', '1 Mar 2025'],
  'a launch date the author entered prints last',
)
assert.deepEqual(portfolioClipFacts({ ...site, outlet: '' }), ['permapress.xyz', 'Founder'], 'the host when no outlet is stored')
assert.equal(portfolioKindLabel('app'), 'Article')
// A square image is an icon, drawn contained; an og:image (no size stored) covers (0210, 0318).
assert.equal(portfolioClipIsIcon({ ...site, width: '512', height: '512' }), true)
assert.equal(portfolioClipIsIcon(site), false)
assert.equal(portfolioClipIsIcon({ ...site, kind: 'page', width: '512', height: '512' }), true, 'a platform icon on a page')
assert.equal(portfolioClipIsIcon({ ...site, kind: 'page', width: '1200', height: '630' }), false)
assert.equal(portfolioClipIsIcon({ ...site, kind: 'image', width: '512', height: '512' }), false, 'a square photo covers')

// A post clip prints the version it pinned (0134), not the post's latest.
const postClip = listing.featured[1]!
assert.equal(postClip.post?.title, 'The tender that never happened')
assert.equal(portfolioClipTitle(postClip), 'The tender that never happened')
assert.match(postClip.post!.href, /^\/posts\/the-tender-d0000000$/)
assert.deepEqual(portfolioClipFacts(postClip), ['PermaPress', '1 Mar 2026'])

// A post another wallet attested is not the portfolio's (0132): the clip stands alone.
const strangerPost = { ...fxSeeds.get('0xd000000000000000000000000000000000000000000000000000000000000001')!, attester: STRANGER }
const strangerListings = createListings({
  ...noClaims,
  queryBySchema: async () => ({ items: [], hasMore: false }),
  getSeeds: fakeGetSeeds((uid) =>
    uid.toLowerCase().startsWith('0xd') ? strangerPost : fxSeeds.get(uid.toLowerCase()),
  ),
})
const strangerListing = await strangerListings.portfolioListing(fx.portfolio)
assert.equal(strangerListing.featured[1]!.post, null)

// Two clips pinning one post at different versions each print their own: the second pin takes
// one more call, since getSeeds reads a seed at one pin per call.
const pinnedTwice: FixtureSeed = {
  ...fxSeeds.get(clipId(5))!,
  seedUid: clipId(6),
  data: { ...fxSeeds.get(clipId(5))!.data, postVersion: '0xd100000000000000000000000000000000000000000000000000000000000002' },
}
const twiceSeeds = new Map([...fxSeeds, [clipId(6), pinnedTwice]])
getSeedsCalls.length = 0
const twice = await createListings({
  ...noClaims,
  queryBySchema: async () => ({ items: [], hasMore: false }),
  getSeeds: fakeGetSeeds((uid) => twiceSeeds.get(uid.toLowerCase())),
}).portfolioListing({ ...fx.portfolio, data: { ...fx.portfolio.data, featured: [clipId(5), clipId(6)] } })
assert.deepEqual(twice.featured.map((c) => c.post?.title), [
  'The tender that never happened',
  'The tender that never happened, revised',
])
assert.equal(getSeedsCalls.filter((c) => c.pins.size > 0).length, 2)

// A dropped file is the author's and has no savedAt: no *Copy saved* (0199).
assert.equal(copySavedAt({ kind: 'image', image: 'x' }), '')
assert.equal(copySavedAt({ kind: 'page', savedAt: '2026-10-17' }), '')
assert.equal(formatClipDate('2025-01-01'), '1 Jan 2025')
assert.deepEqual(
  orderPortfolioClips([{ datePublished: '' }, { datePublished: '2020-01-01' }], 'date').map((c) => c.datePublished),
  ['2020-01-01', ''],
)

// Directories: titles and identities with posts, newest post first; a post counts toward its home
// title only (0132), and toward each author.
{
  const w = '0xa11ce00000000000000000000000000000000000'
  const u = (n: number) => '0x' + n.toString(16).padStart(64, '0')
  const seed = (n: number, schemaName: string, data: Record<string, unknown>, timeCreated = 0, attester = w) =>
    ({ seedUid: u(n), schemaName, attester, timeCreated, data })
  const pubs = [seed(1, 'publication', { name: 'Old' }), seed(2, 'publication', { name: 'New' }), seed(3, 'publication', { name: 'Empty' }), seed(4, 'publication', {})]
  const idents = [seed(11, 'identity', { displayName: 'Ana' }), seed(12, 'identity', { name: 'Bo' }), seed(13, 'identity', { name: 'None' })]
  const posts = [
    seed(21, 'post', { title: 'a', publication: u(1), authors: [u(11)] }, 100),
    seed(22, 'post', { title: 'b', publication: u(2), authors: [u(11), u(12)] }, 300),
    seed(23, 'post', { title: 'c', publication: u(1), authors: [u(12)] }, 200),
    seed(24, 'post', { title: 'd', publication: u(3) }, 400, '0xb0b'),
    seed(25, 'post', { title: 'e', publication: u(4) }, 500),
  ]
  const bySchema: Record<string, unknown[]> = { publication: pubs, identity: idents, post: posts }
  const dir = createListings({
    queryBySchema: async (schema) => ({ items: bySchema[schema] as never, hasMore: false }),
    getSeeds: async () => new Map(),
    ...noClaims,
  })
  const rows = (r: { seed: { seedUid: string }; latestChildSeal: number; postCount: number }[]) =>
    r.map((x) => [x.seed.seedUid, x.latestChildSeal, x.postCount])
  assert.deepEqual(rows(await dir.publicationDirectory()), [[u(2), 300, 1], [u(1), 200, 2]])
  assert.deepEqual(rows((await dir.identityDirectory()).rows), [[u(11), 300, 2], [u(12), 300, 2]])
}

// Claims (0293, 0348): a claimed stand-in's posts are its claimer's, in every list.
{
  const owner = '0xa11ce00000000000000000000000000000000000'
  const them = '0xb0b0000000000000000000000000000000000000'
  const u = (n: number) => '0x' + n.toString(16).padStart(64, '0')
  const seed = (n: number, schemaName: string, data: Record<string, unknown>, timeCreated = 0, attester = owner) =>
    ({ seedUid: u(n), schemaName, attester, timeCreated, data })
  const [pub, stand, jane, rosa] = [1, 11, 12, 13]
  const all: ListedSeed[] = [
    seed(pub, 'publication', { name: 'Saltline Press' }),
    seed(stand, 'identity', { displayName: 'Jane Doe', keptFor: u(pub) }),
    seed(jane, 'identity', { displayName: 'Jane D.' }, 0, them),
    seed(rosa, 'identity', { displayName: 'Rosa Quint' }),
    seed(21, 'post', { title: 'a', publication: u(pub), authors: [u(stand)] }, 100),
    seed(22, 'post', { title: 'b', authors: [u(jane)] }, 200, them),
    seed(23, 'post', { title: 'c', publication: u(pub), authors: [u(stand), u(jane)] }, 300),
    seed(24, 'post', { title: 'd', publication: u(pub), authors: [u(rosa)] }, 400),
  ]
  const listings = (claimed: boolean, fails = false) => {
    const answer = <T,>(value: T): T => {
      if (fails) throw new Error('EAS did not answer')
      return value
    }
    return createListings({
      queryBySchema: async (schema, { attesters }) => ({
        items: all.filter((s) => s.schemaName === schema && (!attesters || attesters.includes(s.attester!))),
      }),
      getSeeds: async (uids) => new Map(uids.flatMap((x) => all.filter((s) => s.seedUid === x).map((s) => [x, s] as const))),
      getClaims: async (uids) => answer(new Map(claimed && uids.includes(u(stand)) ? [[u(stand), { identityUid: u(jane) }]] : [])),
      claimsByIdentity: async (x) => answer(claimed && x === u(jane) ? [u(stand)] : []),
    })
  }
  const ids = (list: ListedSeed[]) => list.map((s) => Number(BigInt(s.seedUid)))
  const claimed = listings(true)
  const ended = listings(false)

  // An identity lists the posts of the stand-ins it claimed, newest first, none twice.
  assert.deepEqual(ids((await claimed.postsForIdentity(u(jane))).posts), [23, 22, 21])
  assert.deepEqual(ids((await ended.postsForIdentity(u(jane))).posts), [23, 22])

  // The directory folds a claimed stand-in into its identity.
  const dirRows = async (l: typeof claimed) => (await l.identityDirectory()).rows.map((r) => [...ids([r.seed]), r.postCount])
  assert.deepEqual(await dirRows(claimed), [[rosa, 1], [jane, 3]])
  assert.deepEqual(await dirRows(ended), [[rosa, 1], [stand, 2], [jane, 2]])

  // A publication's people names the claimer once.
  const publication = all[0]!
  const { posts } = { posts: await claimed.postsForPublication(publication) }
  assert.deepEqual(ids((await claimed.publicationPeople(publication, posts)).people), [rosa, jane])
  assert.deepEqual(ids((await ended.publicationPeople(publication, posts)).people), [rosa, stand, jane])

  // When EAS doesn't answer, the lists are the stand-in's and say the claims are unread.
  const failing = listings(true, true)
  const warn = console.warn
  console.warn = () => {}
  const mine = await failing.postsForIdentity(u(jane))
  assert.deepEqual([ids(mine.posts), mine.claimsUnread], [[23, 22], true])
  assert.equal((await failing.identityDirectory()).claimsUnread, true)
  assert.equal((await failing.publicationPeople(publication, posts)).claimsUnread, true)
  console.warn = warn
  assert.equal((await claimed.postsForIdentity(u(jane))).claimsUnread, false)
}

// A title's archive is every post in it (0132), however many newer posts the rest of the network has.
{
  const owner = '0xa11ce00000000000000000000000000000000000'
  const other = '0xb0b0000000000000000000000000000000000000'
  const u = (n: number) => '0x' + n.toString(16).padStart(64, '0')
  const publication = { seedUid: u(1), attester: owner, data: {} }
  const post = (n: number, timeCreated: number, data: Record<string, unknown> = {}, attester = owner): ListedSeed =>
    ({ seedUid: u(n), schemaName: 'post', attester, timeCreated, data: { title: `Post ${n}`, publication: u(1), ...data } })

  /** Pages `posts` as query does, newest first. `body` marks what only the second read has. */
  const host = (posts: ListedSeed[], { headsFailAt = Infinity, batchFails = 0, gone = [] as string[] } = {}) => {
    const newest = [...posts].sort((a, b) => b.timeCreated - a.timeCreated)
    const queries: { attesters?: readonly string[] }[] = []
    const batches: number[] = []
    const { postsForPublication } = createListings({
      ...noClaims,
      queryBySchema: async (_schema, options) => {
        queries.push(options)
        const { limit, skip = 0, attesters } = options
        if (skip >= headsFailAt) throw new Error('indexer down')
        const listed = newest.filter((p) => !attesters || attesters.includes(p.attester!))
        return { items: listed.slice(skip, skip + limit), hasMore: listed.length > skip + limit }
      },
      getSeeds: async (uids) => {
        batches.push(uids.length)
        if (batches.length === batchFails) throw new Error('bodies down')
        const found = newest.filter((p) => uids.includes(p.seedUid) && !gone.includes(p.seedUid))
        return new Map(found.map((p) => [p.seedUid, { ...p, data: { ...p.data, body: 'read' } }]))
      },
    })
    return { postsForPublication, queries, batches }
  }
  const numbers = (list: ListedSeed[]) => list.map((s) => Number(BigInt(s.seedUid)))
  const strangers = Array.from({ length: 700 }, (_, i) => post(1000 + i, 5000 + i, { publication: u(2) }, other))
  const [oldA, oldB, oldC] = [post(11, 100), post(12, 200), post(13, 300)]

  // Posts older than the network's newest 500 are listed, newest first, with their bodies.
  const busy = host([...strangers, oldA, oldB, oldC])
  const old = await busy.postsForPublication(publication)
  assert.deepEqual(numbers(old), [13, 12, 11])
  assert.ok(old.every((p) => p.data.body === 'read'))
  // Only the title's wallet is asked for, so the read doesn't grow with the network.
  assert.deepEqual(busy.queries.map((q) => q.attesters), [[owner]])

  // An import's own date orders it, not when it was sealed.
  const [y2001, y2002] = ['2001-01-01', '2002-01-01'].map((datePublished, i) => post(15 - i, 400 + i, { datePublished }))
  const imports = [{ ...y2001!, timeCreated: 900 }, y2002!]
  assert.deepEqual(numbers(await host(imports).postsForPublication(publication)), [14, 15])

  // A stranger's post that points at the title, the wallet's post in another title, and one with no title.
  const outside = [post(21, 900, {}, other), post(22, 901, { publication: u(2) }), post(23, 902, { title: ' ' })]
  assert.deepEqual(numbers(await host([...outside, oldA]).postsForPublication(publication)), [11])

  // Unpublished between the two reads.
  assert.deepEqual(numbers(await host([oldA, oldB], { gone: [u(12)] }).postsForPublication(publication)), [11])

  // A title whose attester isn't known has no provable posts (0132), and nothing is asked.
  const unread = host([oldA])
  assert.deepEqual(await unread.postsForPublication({ ...publication, attester: undefined }), [])
  assert.deepEqual([unread.queries.length, unread.batches.length], [0, 0])

  // Past 500 of its own, the bodies come in batches.
  const many = Array.from({ length: 600 }, (_, i) => post(3000 + i, 1000 + i))
  const large = host(many)
  assert.deepEqual(numbers(await large.postsForPublication(publication)), numbers([...many].reverse()))
  assert.deepEqual(large.batches, [250, 250, 100])

  // A page or a batch that fails fails the read: the short list would be cached as the whole one.
  await assert.rejects(host(many, { headsFailAt: 1 }).postsForPublication(publication), /indexer down/)
  await assert.rejects(host(many, { batchFails: 2 }).postsForPublication(publication), /bodies down/)
}

// A redirect isn't kept by browsers: a claim can end (0348).
{
  const cache = redirectCacheHeaders()['Cache-Control']
  assert.match(cache, /\bmax-age=0\b/)
  assert.match(cache, /\bs-maxage=15\b/)
  assert.doesNotMatch(cache, /stale-while-revalidate/)
}

// Seal dates print the UTC day in any zone, as the archive byline and clip dates do (0174).
{
  const zone = process.env.TZ
  process.env.TZ = 'America/New_York'
  const lateUtc = Date.UTC(2026, 2, 12, 2, 30)
  assert.equal(new Date(lateUtc).getDate(), 11)
  assert.equal(formatSealDate(lateUtc), '12 March 2026')
  assert.equal(formatSealDateShort(lateUtc / 1000), '12 Mar 2026')
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
}

// TOKEN_HEX, PUB_COLORS and NO_SEED_ACCENT are tokens.css's colours, for code that can't read it.
{
  const css = readFileSync(new URL('../packages/imprint/styles/tokens.css', import.meta.url), 'utf8')
  const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')))
  const declared = Object.fromEntries(
    [...root.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,8});/gi)].map((m) => [m[1], m[2].toLowerCase()]),
  )
  assert.deepEqual(TOKEN_HEX, declared)
  assert.deepEqual(PUB_COLORS.map((c) => c.toLowerCase()), [1, 2, 3, 4, 5, 6].map((n) => declared[`pub-${n}`]))
  assert.equal(NO_SEED_ACCENT.toLowerCase(), declared['ink-2'])
}

console.log('ok — Reader lib tests passed')
