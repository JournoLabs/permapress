import { describe, expect, test } from 'bun:test'
import { identityAccent, isReservedHue, resolveAccent } from './accent'
import {
  IDENTITY_BANNER_STYLES,
  PORTFOLIO_BANNER_STYLES,
  PUBLICATION_BANNER_STYLES,
  emptyBand,
  resolveBannerStyle,
  type BandKind,
  type BannerStyle,
} from './band'
import { mulberry } from './bandStyles'

const UID = '0x6a3f1c90b2e44d7a8f05c3e19d2b7a6e40c8f1d3925e7b0a4c6d81f2e3b5a970'
const OTHER = '0x1b07e2d4c9a85f3e60d2b7c41a9e8f05d3c6b2a7e14f90c8d5b3a26e7f1c0d48'

/** Deterministic stand-ins for seed uids: 64 random hex digits from a fixed seed. */
const uids = (n: number, seed = 7) => {
  const r = mulberry(seed)
  return Array.from(
    { length: n },
    () => '0x' + Array.from({ length: 64 }, () => Math.floor(r() * 16).toString(16)).join(''),
  )
}

/** For the tests that draw every style across many uids: about 8 s on a CI runner, past bun's 5 s default. */
const SWEEP_TIMEOUT = 30_000

const STYLES: [BandKind, readonly BannerStyle[]][] = [
  ['publication', PUBLICATION_BANNER_STYLES],
  ['identity', IDENTITY_BANNER_STYLES],
  ['portfolio', PORTFOLIO_BANNER_STYLES],
]
const GENERATIVE = STYLES.flatMap(([kind, styles]) =>
  styles.filter((s) => s !== 'tint').map((style) => [kind, style] as const),
)

const accentFor = (kind: BandKind, seedUid: string) =>
  kind === 'publication' ? resolveAccent('publication', { seedUid }) : identityAccent(seedUid)

const band = (kind: BandKind, seedUid: string, bannerStyle?: unknown, id?: string) =>
  emptyBand({ kind, seedUid, accent: accentFor(kind, seedUid), bannerStyle, id })

/** Every colour the band paints, CSS and SVG. */
const colours = (b: ReturnType<typeof emptyBand>): string[] =>
  `${b.css.backgroundColor} ${b.svg ?? ''}`.match(/#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi) ?? []

const hueOfColour = (c: string): number => {
  const hsl = c.match(/^hsl\(\s*([\d.]+)/i)
  if (hsl) return Number(hsl[1])
  const hex = c.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}

describe('resolveBannerStyle', () => {
  test('absent or unknown is tint', () => {
    for (const kind of ['publication', 'identity', 'portfolio'] as const) {
      for (const v of [undefined, null, '', 'wash', 'solid', 'ruled', 'endpaper', 'fingerprint', 3]) {
        expect(resolveBannerStyle(kind, v)).toBe('tint')
      }
    }
  })

  test('a style of another kind is tint', () => {
    for (const [kind, own] of STYLES) {
      for (const [other, styles] of STYLES) {
        if (other === kind) continue
        for (const s of styles) if (!own.includes(s)) expect(resolveBannerStyle(kind, s)).toBe('tint')
      }
    }
    expect(band('publication', UID, 'swirl')).toEqual(band('publication', UID))
    expect(band('identity', UID, 'guilloche')).toEqual(band('identity', UID))
    expect(band('portfolio', UID, 'swirl')).toEqual(band('portfolio', UID))
    expect(band('identity', UID, 'clippings')).toEqual(band('identity', UID))
  })

  test('keeps each style of its own kind', () => {
    for (const [kind, styles] of STYLES) for (const s of styles) expect(resolveBannerStyle(kind, s)).toBe(s)
  })
})

describe('emptyBand', () => {
  test('tint is the accent at 14% on paper, as CSS, with no SVG', () => {
    const b = band('publication', UID)
    expect(b.style).toBe('tint')
    expect(b.svg).toBeUndefined()
    expect(b.css).toEqual({
      backgroundColor: `color-mix(in srgb, ${resolveAccent('publication', { seedUid: UID })} 14%, var(--paper))`,
    })
  })

  test('a generative band is one SVG on the 1200 × 160 frame, covering the band from the left', () => {
    for (const [kind, style] of GENERATIVE) {
      const { svg } = band(kind, UID, style)
      expect(svg).toStartWith('<svg ')
      expect(svg!.match(/<svg /g)).toHaveLength(1)
      expect(svg).toContain('viewBox="0 0 1200 160"')
      expect(svg).toContain('preserveAspectRatio="xMinYMid slice"')
    }
  })

  test('the ground is the accent at 7%, and the lower half fades to it', () => {
    for (const [kind, style] of GENERATIVE) {
      const accent = accentFor(kind, UID)
      const ground = `color-mix(in srgb, ${accent} 7%, var(--paper))`
      const b = band(kind, UID, style, 'x')
      expect(b.css.backgroundColor).toBe(ground)
      expect(b.svg).toContain(`<rect width="1200" height="160" style="fill:${ground}"/>`)
      expect(b.svg).toContain(`<stop offset=".5" style="stop-color:${ground};stop-opacity:0"/>`)
      expect(b.svg).toContain(`<stop offset="1" style="stop-color:${ground};stop-opacity:.92"/>`)
      expect(b.svg).toContain('fill="url(#xf)"')
    }
  })

  test('ids inside the SVG carry the instance id, so two bands on one page never share one', () => {
    for (const [kind, style] of GENERATIVE) {
      const one = band(kind, UID, style, 'qxA').svg!
      const two = band(kind, UID, style, 'qxB').svg!
      const ids = (svg: string) => [...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1])
      expect(ids(one).length).toBeGreaterThan(0)
      expect(ids(one).every((i) => i.startsWith('qxA'))).toBe(true)
      expect(ids(two).every((i) => i.startsWith('qxB'))).toBe(true)
      expect(one.replaceAll('qxA', 'qxB')).toBe(two)
    }
  })

  test('one record draws one band per style: any uid spelling, any number of calls', () => {
    for (const [kind, styles] of STYLES) {
      for (const s of styles) {
        const a = band(kind, UID, s, 'k')
        const respelled = emptyBand({
          kind,
          seedUid: `  ${UID.slice(2).toUpperCase()} `,
          accent: accentFor(kind, UID),
          bannerStyle: s,
          id: 'k',
        })
        expect(respelled).toEqual(a)
        expect(band(kind, UID, s, 'k')).toEqual(a)
      }
    }
  })

  test('the pattern changes with the uid and with the style', () => {
    for (const [kind, style] of GENERATIVE) {
      const accent = accentFor(kind, UID)
      const draw = (seedUid: string) => emptyBand({ kind, seedUid, accent, bannerStyle: style, id: 'k' }).svg
      expect(draw(OTHER)).not.toBe(draw(UID))
    }
    const bodies = new Set(GENERATIVE.map(([kind, style]) => band(kind, UID, style, 'k').svg))
    expect(bodies.size).toBe(GENERATIVE.length)
  })

  test('no style paints any colour but the accent, and the accent skips the reserved hues', () => {
    for (const seedUid of uids(40)) {
      for (const [kind, styles] of STYLES) {
        const accent = accentFor(kind, seedUid)
        for (const s of styles) {
          const painted = colours(band(kind, seedUid, s))
          expect(painted.length).toBeGreaterThan(0)
          for (const c of painted) {
            expect(c.toLowerCase()).toBe(accent.toLowerCase())
            expect(isReservedHue(hueOfColour(c))).toBe(false)
          }
        }
      }
    }
  }, SWEEP_TIMEOUT)

  test('the frame height defaults to 160', () => {
    for (const [kind, style] of GENERATIVE) {
      const accent = accentFor(kind, UID)
      expect(emptyBand({ kind, seedUid: UID, accent, bannerStyle: style, frameHeight: 160 })).toEqual(
        band(kind, UID, style),
      )
    }
  })

  test('the share card draws its banner on a 1200 × 300 frame, ground and calm edge included', () => {
    for (const [kind, style] of GENERATIVE) {
      const accent = accentFor(kind, UID)
      const ground = `color-mix(in srgb, ${accent} 7%, var(--paper))`
      const b = emptyBand({ kind, seedUid: UID, accent, bannerStyle: style, id: 'x', frameHeight: 300 })
      expect(b.style).toBe(style)
      expect(b.svg).toContain('viewBox="0 0 1200 300"')
      expect(b.svg).toContain(`<rect width="1200" height="300" style="fill:${ground}"/>`)
      expect(b.svg).toContain('<rect width="1200" height="300" fill="url(#xf)"/>')
      expect(b.svg).not.toContain('height="160"')
    }
    const tint = emptyBand({ kind: 'publication', seedUid: UID, accent: '#336699', frameHeight: 300 })
    expect(tint).toEqual(emptyBand({ kind: 'publication', seedUid: UID, accent: '#336699' }))
  })

  test('a taller frame is drawn, not stretched: more of the pattern at the same scale', () => {
    for (const [kind, style] of GENERATIVE) {
      const accent = accentFor(kind, UID)
      const at = (frameHeight: number) =>
        emptyBand({ kind, seedUid: UID, accent, bannerStyle: style, id: 'k', frameHeight }).svg!
      const short = at(160)
      const tall = at(300)
      // A stretched drawing would be the 160 one under a taller viewBox.
      expect(tall.replace('0 0 1200 300', '0 0 1200 160').replaceAll('height="300"', 'height="160"')).not.toBe(
        short,
      )
      if (style === 'lsystem') {
        // The plants stand on the lower edge and grow with the frame.
        const base = (svg: string) => Number(svg.match(/<path d="M[\d.]+ ([\d.]+)l/)![1])
        expect(base(short)).toBe(164)
        expect(base(tall)).toBe(304)
      } else {
        // Every other style fills the frame, so more frame is more drawing.
        expect({ style, grew: tall.length > short.length * 1.05 }).toEqual({ style, grew: true })
      }
    }
  })

  test('on the taller frame, too, no style paints any colour but the accent', () => {
    for (const seedUid of uids(10, 3)) {
      for (const [kind, style] of GENERATIVE) {
        const accent = accentFor(kind, seedUid)
        const b = emptyBand({ kind, seedUid, accent, bannerStyle: style, frameHeight: 300 })
        for (const c of colours(b)) expect(c.toLowerCase()).toBe(accent.toLowerCase())
      }
    }
  }, SWEEP_TIMEOUT)

  test('every band is at most 80 KB uncompressed', () => {
    // The SVG is drawn on a fixed frame, so its bytes are the same at every width, desktop included.
    const budget = 80 * 1024
    for (const [kind, style] of GENERATIVE) {
      let worst = 0
      // 20 uids from this seed include the largest lsystem of the first 60 (76.5 KB), the closest to the budget.
      for (const seedUid of uids(20, 11)) {
        worst = Math.max(worst, new TextEncoder().encode(band(kind, seedUid, style).svg!).length)
      }
      expect({ style, over: worst > budget }).toEqual({ style, over: false })
    }
  }, SWEEP_TIMEOUT)
})
