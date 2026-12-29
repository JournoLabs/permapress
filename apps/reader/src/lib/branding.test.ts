// A site's own logo, icon and share card, and that permapress.xyz's stay as they were.
import { afterAll, describe, expect, mock, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { TOKEN_HEX } from '@permapress/imprint'
import { Resvg } from '@resvg/resvg-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { PERMAPRESS_SITE, readSiteSettings, siteSettingsBuild } from '../../site-settings.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'branding-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))

/** A branding folder holding these files. */
let folders = 0
function folder(files: Record<string, string | Uint8Array>): string {
  const dir = join(tmp, String((folders += 1)))
  mkdirSync(dir)
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes)
  return dir
}

const svg = (body: string, attributes = 'width="120" height="40"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`
const BLOCK = '<rect width="100%" height="100%" fill="#101010"/>'
const WIDE_LOGO = svg(BLOCK)
const png = (source: string) => new Uint8Array(new Resvg(source).render().asPng())
const PNG_LOGO = png(WIDE_LOGO)
const hash8 = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex').slice(0, 8)

// This process is an owner's site, with a logo. permapress.xyz is passed in by name.
const ownDir = folder({ 'logo.svg': WIDE_LOGO })
process.env.SITE_ADDRESS = 'words.example.org'
process.env.SITE_SCOPE = 'network'
process.env.SITE_NAME = 'Example Words'
process.env.SITE_BRANDING_DIR = ownDir
process.env.THEME_VERSION = 'theme0000000'

// Vite inlines these as data URLs; Bun doesn't.
for (const [file, type] of [
  ['../../branding-default/icon.png', 'image/png'],
  ...['Geist-Regular', 'Geist-Bold', 'Geist-Black', 'GeistMono-Regular'].map((f) => [`og/fonts/${f}.ttf`, 'font/ttf']),
]) {
  const path = join(import.meta.dir, file!)
  mock.module(`${path}?inline`, () => ({ default: `data:${type};base64,${readFileSync(path).toString('base64')}` }))
}
mock.module('./query', () => ({ siteGetSeed: async () => null }))

const { brandingResponse, brandVersion, iconLinks, readBranding, siteBranding } = await import('./branding')
const { siteBrandFor, siteConfig } = await import('./siteConfig')
const { shareImagePath } = await import('./og/path')
const { cardElement, renderCard, renderSiteCard } = await import('./og/card')
const { defaultCard, socialMetaForPost, socialMetaForPublication } = await import('./socialMeta')
const { GET: brandingRoute } = await import('../pages/branding/[file]')
const { GET: siteCardRoute, siteCard } = await import('../pages/og/site.png')

const OWNER = readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network', SITE_NAME: 'Example Words' })
const SEED = { seedUid: `0x${'ab'.repeat(32)}`, versionUid: `0x${'cd'.repeat(32)}`, data: { name: 'The Ledger' } }

describe('readBranding', () => {
  test('with no folder, or a missing one, there is no logo and the icon is a plain square', () => {
    for (const branding of [readBranding(undefined), readBranding(join(tmp, 'nowhere')), readBranding(folder({}))]) {
      expect(branding.logo).toBeNull()
      expect(branding.icon.type).toBe('image/png')
      expect(branding.icon.bytes).toEqual(readFileSync(join(import.meta.dir, '../../branding-default/icon.png')))
      expect(branding.icon.version).toBe(hash8(branding.icon.bytes))
    }
  })

  test('the default icon is a square of ink and nothing else', () => {
    const { bytes } = readBranding(undefined).icon
    const side = bytes.readUInt32BE(16)
    expect(bytes.readUInt32BE(20)).toBe(side)
    const drawn = new Resvg(
      svg(`<image width="${side}" height="${side}" href="data:image/png;base64,${bytes.toString('base64')}"/>`, `width="${side}" height="${side}"`),
    ).render().pixels
    const colours = new Set<string>()
    for (let i = 0; i < drawn.length; i += 4) colours.add(drawn.subarray(i, i + 4).join(','))
    const ink = [1, 3, 5].map((at) => parseInt(TOKEN_HEX.ink.slice(at, at + 2), 16))
    expect([...colours]).toEqual([[...ink, 255].join(',')])
  })

  test('reads a logo and an icon, each with its own version', () => {
    const branding = readBranding(folder({ 'logo.png': PNG_LOGO, 'icon.png': PNG_LOGO }))
    expect(branding.logo).toEqual({ bytes: Buffer.from(PNG_LOGO), type: 'image/png', version: hash8(PNG_LOGO) })
    expect(branding.icon).toEqual(branding.logo!)
  })

  test('logo.svg wins over logo.png', () => {
    const { logo } = readBranding(folder({ 'logo.svg': WIDE_LOGO, 'logo.png': PNG_LOGO }))
    expect(logo!.type).toBe('image/svg+xml')
    expect(logo!.version).toBe(hash8(WIDE_LOGO))
  })

  test('takes an SVG with a declaration, comments and a doctype before it', () => {
    const source = `\uFEFF<?xml version="1.0"?>\n<!-- a -->\n<!-- b -->\n<!DOCTYPE svg [ <!ENTITY a "b"> ]>\n${WIDE_LOGO}`
    expect(readBranding(folder({ 'logo.svg': source })).logo!.type).toBe('image/svg+xml')
  })

  test.each([
    ['logo.svg', '<html><svg></svg></html>'],
    ['logo.svg', PNG_LOGO],
    ['logo.svg', `${'<!---->'.repeat(5000)}x`],
    ['logo.png', WIDE_LOGO],
    ['icon.png', 'not an image'],
  ])('refuses %s when its bytes are another type', (name, bytes) => {
    const read = () => readBranding(folder({ [name]: bytes }))
    expect(read).toThrow(name)
    expect(read).toThrow('1 MiB')
  })

  test.each([
    ['none', '<svg width="120" height="40"></svg>'],
    ['another', '<svg xmlns="http://example.com/svg" width="120" height="40"></svg>'],
    ['the prefixed root’s not declared', '<svg:svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"></svg:svg>'],
  ])('refuses an SVG whose xmlns is %s, saying what to add', (_, source) => {
    const read = () => readBranding(folder({ 'logo.svg': source }))
    expect(read).toThrow('logo.svg')
    expect(read).toThrow('Add xmlns')
    expect(read).toThrow('="http://www.w3.org/2000/svg"')
  })

  test('takes an SVG under the prefixed root', () => {
    const source = '<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="120" height="40"/>'
    expect(readBranding(folder({ 'logo.svg': source })).logo).not.toBeNull()
  })

  test.each([
    ['is cut off', `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect`],
    ['uses a name it never declares', svg('<a:b/>')],
    ['uses an entity it never declares', svg('<title>&nbsp;</title>')],
  ])('refuses an SVG that %s', (_, source) => {
    const read = () => readBranding(folder({ 'logo.svg': source }))
    expect(read).toThrow('logo.svg')
    expect(read).toThrow('Export it again')
  })

  // Cut off too: had the renderer been given one, the start would stop.
  test.each([
    ['names a file', svg('<feImage href="/srv/x.png"/><rect')],
    ['declares an entity', `<!DOCTYPE svg [ <!ENTITY a "b"> ]>${svg('<rect')}`],
  ])('does not render at start an SVG that %s', (_, source) => {
    expect(readBranding(folder({ 'logo.svg': source })).logo).not.toBeNull()
  })

  test('takes a namespace written as an entity, which browsers read', () => {
    const source = '<!DOCTYPE svg [ <!ENTITY ns "http://www.w3.org/2000/svg"> ]><svg xmlns="&ns;" width="4" height="4"/>'
    expect(readBranding(folder({ 'logo.svg': source })).logo).not.toBeNull()
  })

  test.each(['logo.svg', 'logo.png', 'icon.png'])('refuses %s over 1 MiB', (name) => {
    const start = Buffer.from(name.endsWith('.svg') ? WIDE_LOGO : PNG_LOGO)
    const sized = (length: number) => Buffer.concat([start, Buffer.alloc(length - start.length, 32)])
    expect(() => readBranding(folder({ [name]: sized(1024 * 1024) }))).not.toThrow()
    const read = () => readBranding(folder({ [name]: sized(1024 * 1024 + 1) }))
    expect(read).toThrow(name)
    expect(read).toThrow('1 MiB')
  })
})

describe('the folder setting', () => {
  test('a site reads it once', () => {
    const first = siteBranding(siteConfig())!
    writeFileSync(join(ownDir, 'logo.svg'), svg('<circle r="1"/>'))
    expect(siteBranding(siteConfig())).toBe(first)
    expect(first.logo!.version).toBe(hash8(WIDE_LOGO))
  })

  test('permapress.xyz never reads it', () => {
    expect(siteBranding(PERMAPRESS_SITE)).toBeNull()
  })

  test("can't be set with SITE_PERMAPRESS=on", () => {
    expect(() => readSiteSettings({ SITE_PERMAPRESS: 'on', SITE_BRANDING_DIR: '/srv/brand' })).toThrow('SITE_BRANDING_DIR')
  })

  test('a build does not record it: the folder is on the running server', () => {
    let recorded = ''
    siteSettingsBuild({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network', SITE_BRANDING_DIR: '/srv/brand' })
      .hooks['astro:config:setup']({
        command: 'build',
        updateConfig: (config) => (recorded = config.vite.define['import.meta.env.SITE_BUILD_ENV']!),
      })
    expect(recorded).toContain('words.example.org')
    expect(recorded).not.toContain('SITE_BRANDING_DIR')
  })
})

describe('brandVersion', () => {
  const branding = readBranding(folder({ 'logo.svg': WIDE_LOGO }))

  test('moves with the name, the address and the logo', () => {
    const version = brandVersion(OWNER, branding)
    expect(version).toMatch(/^[0-9a-f]{8}$/)
    expect(brandVersion({ ...OWNER }, branding)).toBe(version)
    for (const other of [
      brandVersion({ ...OWNER, name: 'Other Words' }, branding),
      brandVersion({ ...OWNER, address: 'other.example.org' }, branding),
      brandVersion(OWNER, readBranding(folder({ 'logo.png': PNG_LOGO }))),
      brandVersion(OWNER, readBranding(undefined)),
    ]) {
      expect(other).not.toBe(version)
    }
  })
})

describe('card addresses', () => {
  const page = `publications/the-ledger-abababab/${SEED.versionUid}.png`
  const branding = readBranding(folder({ 'logo.svg': WIDE_LOGO }))

  test("an owner's carry the brand in the theme segment", () => {
    const at = (site = OWNER, brand = branding) => shareImagePath('publications', SEED, site, brand)
    expect(at()).toBe(`/og/theme0000000-${brandVersion(OWNER, branding)}/${page}`)
    expect(at({ ...OWNER, name: 'Other Words' })).not.toBe(at())
    expect(at({ ...OWNER, address: 'other.example.org' })).not.toBe(at())
    expect(at(OWNER, readBranding(undefined))).not.toBe(at())
    expect(socialMetaForPublication(SEED as never).image).toMatch(/^\/og\/theme0000000-[0-9a-f]{8}\/publications\//)
  })

  test("permapress.xyz's are unchanged", () => {
    expect(shareImagePath('publications', SEED, PERMAPRESS_SITE)).toBe(`/og/theme0000000/${page}`)
    expect(socialMetaForPublication(SEED as never, PERMAPRESS_SITE).image).toBe(`/og/theme0000000/${page}`)
  })
})

describe('the default card, the icons and the header', () => {
  const post = { seedUid: SEED.seedUid, data: { title: 'A post' } } as never
  const branding = readBranding(folder({ 'logo.svg': WIDE_LOGO }))

  test("an owner's pages fall back to /og/site.png", () => {
    const image = `/og/site.png?v=${brandVersion(OWNER, siteBranding(OWNER)!)}`
    const card = { image, imageAlt: 'Example Words', imageWidth: 1200, imageHeight: 630, imageType: 'image/png' }
    expect(defaultCard(OWNER)).toEqual(card)
    expect(socialMetaForPost(post, null, OWNER)).toMatchObject(card)
    // A renamed site's card has a new address, so nothing keeps showing the old name.
    expect(defaultCard({ ...OWNER, name: 'Other Words' }).image).not.toBe(image)
  })

  test("permapress.xyz's fall back to /og.png", () => {
    const card = {
      image: '/og.png',
      imageAlt: 'PermaPress — An escape hatch for walled gardens',
      imageWidth: 2400,
      imageHeight: 1260,
      imageType: 'image/png',
    }
    expect(defaultCard(PERMAPRESS_SITE)).toEqual(card)
    expect(socialMetaForPost(post, null, PERMAPRESS_SITE)).toMatchObject(card)
  })

  test("an owner's pages link the icon under /branding, and no web manifest", () => {
    const href = `/branding/icon.png?v=${branding.icon.version}`
    expect(iconLinks(branding)).toEqual([
      { rel: 'icon', type: 'image/png', href },
      { rel: 'apple-touch-icon', href },
    ])
    const layout = readFileSync(join(import.meta.dir, '../layouts/PublicLayout.astro'), 'utf8')
    expect(layout).toContain('iconLinks(')
    expect(layout).not.toContain('webmanifest')
    expect(layout).not.toContain('favicon')
  })

  test("permapress.xyz's icon link is unchanged", () => {
    expect(iconLinks(siteBranding(PERMAPRESS_SITE))).toEqual([{ rel: 'icon', href: '/favicon.ico', sizes: 'any' }])
  })

  test("the header is given the logo's address with its version", () => {
    expect(siteBrandFor(OWNER, branding.logo)!.logoUrl).toBe(`/branding/logo.svg?v=${branding.logo!.version}`)
    const raster = readBranding(folder({ 'logo.png': PNG_LOGO })).logo!
    expect(siteBrandFor(OWNER, raster)!.logoUrl).toBe(`/branding/logo.png?v=${raster.version}`)
    expect(siteBrandFor(OWNER, null)!.logoUrl).toBeNull()
    expect(siteBrandFor(PERMAPRESS_SITE, branding.logo)).toBeNull()
  })
})

describe('/branding/[file]', () => {
  const branding = readBranding(folder({ 'logo.svg': WIDE_LOGO, 'logo.png': PNG_LOGO }))

  test.each([
    ['logo.svg', 'image/svg+xml', branding.logo!],
    ['icon.png', 'image/png', branding.icon],
  ])('serves %s so that nothing in it can run', async (name, type, file) => {
    const response = brandingResponse(name, branding)
    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toEqual({
      'cache-control': 'public, s-maxage=300, stale-while-revalidate=86400',
      'content-length': String(file.bytes.length),
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'content-type': type,
      'x-content-type-options': 'nosniff',
    })
    expect(Buffer.from(await response.arrayBuffer()).equals(file.bytes)).toBe(true)
  })

  test.each(['logo.png', 'logo', 'Logo.svg', '../logo.svg', '..', '../../.env', 'icon.svg', 'other.png', undefined])(
    'does not serve %p',
    (name) => {
      expect(brandingResponse(name, branding).status).toBe(404)
    },
  )

  test('serves no logo when there is none, and nothing on permapress.xyz', () => {
    expect(brandingResponse('logo.svg', readBranding(undefined)).status).toBe(404)
    for (const name of ['logo.svg', 'icon.png']) expect(brandingResponse(name, null).status).toBe(404)
  })

  test('the route serves this site’s folder', async () => {
    const response = await brandingRoute({ params: { file: 'logo.svg' } } as never)
    expect(await response.text()).toBe(WIDE_LOGO)
  })
})

describe('share cards', () => {
  const head = {
    kind: 'publication' as const,
    seedUid: SEED.seedUid,
    name: 'The Ledger',
    text: 'About it',
    address: 'words.example.org/the-ledger-abababab',
    accent: '#336699',
    bannerStyle: null,
    cover: null,
    coverFocal: null,
    mark: null,
  }
  const brandWith = (files: Record<string, string | Uint8Array>) => ({
    name: 'Example Words',
    logo: readBranding(folder(files)).logo,
  })
  const markup = async (brand: Parameters<typeof cardElement>[1]) =>
    renderToStaticMarkup((await cardElement(head, brand)).element)

  test('permapress.xyz draws its own name, where it did', async () => {
    const html = await markup(null)
    expect(html).toContain('>PermaPress</div>')
    expect(html).toContain('max-width:820px')
  })

  test.each([
    ['an SVG', { 'logo.svg': WIDE_LOGO }],
    ['a PNG', { 'logo.png': PNG_LOGO }],
    ['an SVG with only a viewBox', { 'logo.svg': svg(BLOCK, 'viewBox="0 0 120 40"') }],
  ])('draws %s logo, scaled to fit', async (_, files) => {
    const html = await markup(brandWith(files))
    expect(html).toMatch(/<img src="data:image\/png;base64,[^"]+" width="120" height="40"/)
    expect(html).not.toContain('PermaPress')
    expect(html).not.toContain('>Example Words<')
  })

  test.each([
    ['there is none', {}],
    ['the SVG has no readable size', { 'logo.svg': svg(BLOCK, 'width="100%"') }],
    ['the PNG is cut off', { 'logo.png': PNG_LOGO.slice(0, 30) }],
    ['the SVG draws nothing', { 'logo.svg': svg('') }],
    ['the SVG has live text, which the card renderer drops', { 'logo.svg': svg(`${BLOCK}<text y="20">Words</text>`) }],
    ['the SVG is far wider than tall', { 'logo.svg': svg(BLOCK, 'width="100000" height="1"') }],
  ])('draws the name when %s', async (_, files) => {
    const brand = brandWith(files)
    const html = await markup(brand)
    expect(html).toContain('>Example Words</div>')
    expect(html).not.toContain('PermaPress')
    expect((await renderCard(head, brand)).png.length).toBeGreaterThan(1000)
  })

  test('draws the name for a cut-off SVG, should one get past the start', async () => {
    const bytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect')
    const brand = { name: 'Example Words', logo: { bytes, type: 'image/svg+xml' as const, version: 'x' } }
    expect(await markup(brand)).toContain('>Example Words</div>')
  })

  /** How many pixels of a drawn PNG are the magenta of the file on disk. */
  const magenta = (card: Uint8Array) => {
    const { pixels } = new Resvg(
      svg(`<image width="1200" height="630" href="data:image/png;base64,${Buffer.from(card).toString('base64')}"/>`, 'width="1200" height="630"'),
    ).render()
    let found = 0
    for (let at = 0; at < pixels.length; at += 4) {
      if (pixels[at]! > 240 && pixels[at + 1]! < 16 && pixels[at + 2]! > 240) found += 1
    }
    return found
  }
  const secret = join(folder({ 'secret.png': png(svg('<rect width="100%" height="100%" fill="#ff00ff"/>')) }), 'secret.png')
  const filtered = (href: string, tag = 'feImage') =>
    `<filter id="f" x="0" y="0" width="1" height="1"><${tag} href="${href}"/></filter><rect width="120" height="40" filter="url(#f)"/>`
  const prefixed = `<svg:svg xmlns:svg="http://www.w3.org/2000/svg" width="120" height="40"><svg:filter id="f" x="0" y="0" width="1" height="1"><svg:feImage href="${secret}"/></svg:filter><svg:rect width="120" height="40" filter="url(#f)"/></svg:svg>`

  test('the renderer itself does read a file through feImage', () => {
    expect(magenta(png(svg(filtered(secret))))).toBeGreaterThan(0)
  })

  test.each([
    ['an absolute path', svg(filtered(secret))],
    ['a relative path', svg(filtered(relative(process.cwd(), secret)))],
    ['xlink:href in single quotes', svg(filtered(secret).replace(`href="${secret}"`, `xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href='${secret}'`))],
    ['a prefixed feImage', prefixed],
    ['an href behind another attribute’s text', svg(filtered(secret).replace('<feImage ', `<feImage data-a='href="#' `))],
    ['an entity', `<!DOCTYPE svg [ <!ENTITY e '<feImage href="${secret}"/>'> ]>${svg('<filter id="f" x="0" y="0" width="1" height="1">&e;</filter><rect width="120" height="40" filter="url(#f)"/>')}`],
    ['a nested SVG image', svg(`<image width="120" height="40" href="data:image/svg+xml;base64,${Buffer.from(svg(filtered(secret))).toString('base64')}"/>`)],
  ])('an SVG naming a file by %s puts none of it on a card', async (_, source) => {
    const brand = brandWith({ 'logo.svg': source })
    expect(magenta((await renderCard(head, brand)).png)).toBe(0)
    expect(magenta((await renderSiteCard(brand, head.address)).png)).toBe(0)
    expect(await markup(brand)).toContain('>Example Words</div>')
  })

  test.each([
    ['declares an entity', `<!DOCTYPE svg [ <!ENTITY a "b"> ]>${svg(BLOCK)}`],
    ['names a URL', svg(`${BLOCK}<a href="http://example.com/"/>`)],
    ['writes a reference in a character reference', svg(`${BLOCK}<use href="&#35;a"/>`)],
    ['points url() outside itself', svg(`${BLOCK}<rect fill="url(other.svg#g)"/>`)],
  ])('draws the name for an SVG that %s', async (_, source) => {
    expect(await markup(brandWith({ 'logo.svg': source }))).toContain('>Example Words</div>')
  })

  test('draws a logo that refers only to itself and to inline images', async () => {
    const source = `<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">${svg(
      `<linearGradient id="g"><stop stop-color="#101010"/></linearGradient><rect id="r" width="60" height="40" fill="url(#g)"/>` +
        `<rect width="1" height="1" style="fill: url('#g')"/><use href="#r" x="60"/>` +
        `<image width="1" height="1" href="data:image/png;base64,${Buffer.from(PNG_LOGO).toString('base64')}"/>`,
    )}`
    expect(await markup(brandWith({ 'logo.svg': source }))).toMatch(/<img src="data:image\/png/)
  })

  test("an SVG can't make the card read a file or fetch anything", async () => {
    let hits = 0
    const server = Bun.serve({ port: 0, fetch: () => ((hits += 1), new Response(PNG_LOGO)) })
    const fetched = globalThis.fetch
    globalThis.fetch = mock(() => Promise.reject(new Error('fetch'))) as never
    try {
      const file = join(folder({ 'secret.png': PNG_LOGO }), 'secret.png')
      const inner = svg(`<image width="120" height="40" href="${file}"/>`)
      for (const href of [
        file,
        `file://${file}`,
        `http://127.0.0.1:${server.port}/a.png`,
        `data:image/svg+xml;base64,${Buffer.from(inner).toString('base64')}`,
      ]) {
        const source = svg(`<image width="120" height="40" href="${href}"/><style>@import url(${href});</style>`)
        // Nothing of the file is drawn, so the logo is empty and the name stands in.
        expect(await markup(brandWith({ 'logo.svg': source }))).toContain('>Example Words</div>')
      }
      expect(globalThis.fetch).not.toHaveBeenCalled()
      expect(hits).toBe(0)
    } finally {
      globalThis.fetch = fetched
      server.stop(true)
    }
  })

  test('the default card draws the logo, else the name, and the address', async () => {
    const card = async (brand: ReturnType<typeof brandWith>) =>
      renderToStaticMarkup((await import('./og/card')).siteCardElement(brand, 'words.example.org'))
    expect(await card(brandWith({ 'logo.svg': WIDE_LOGO }))).toMatch(/<img src="data:image\/png/)
    const named = await card(brandWith({}))
    expect(named).toContain('>Example Words</div>')
    expect(named).toContain('>words.example.org</div>')
    expect(named).not.toContain('PermaPress')
    const { png: bytes } = await renderSiteCard(brandWith({}), 'words.example.org')
    expect([Buffer.from(bytes).readUInt32BE(16), Buffer.from(bytes).readUInt32BE(20)]).toEqual([1200, 630])
  })

  test('the default card’s address is on the card', async () => {
    const card = await renderSiteCard(brandWith({}), 'words.example.org')
    const { pixels } = new Resvg(
      svg(`<image width="1200" height="630" href="data:image/png;base64,${Buffer.from(card.png).toString('base64')}"/>`, 'width="1200" height="630"'),
    ).render()
    // The red channel, over the band at the foot where the address is set.
    let inked = 0
    for (let at = 540 * 1200 * 4; at < 600 * 1200 * 4; at += 4) if (pixels[at]! < 200) inked += 1
    expect(inked).toBeGreaterThan(200)
  })

  test('/og/site.png is an owner’s card; permapress.xyz has none', async () => {
    const response = await siteCardRoute({} as never)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(response.headers.get('cache-control')).toBe('public, s-maxage=300, stale-while-revalidate=86400')
    expect((await siteCard(PERMAPRESS_SITE)).status).toBe(404)
  })
})
