import { describe, expect, test } from 'bun:test'
import {
  ACCENT_FAMILIES,
  ACCENT_UID,
  NO_SEED_ACCENT,
  PUB_COLORS,
  accentOptions,
  accentToSealAtFirstPublish,
  draftAccentFamily,
  familyAccent,
  familyHue,
  identityAccent,
  isReservedHue,
  oklchToLinearSrgb,
  pubAccentFromSeed,
  resolveAccent,
  seedAccent,
} from './accent'
import { mulberry } from './bandStyles'

const UID = '0x6a3f1c90b2e44d7a8f05c3e19d2b7a6e40c8f1d3925e7b0a4c6d81f2e3b5a970'
const LOCAL = 'k3Jq9xT2vWmB'

const uids = (n: number, seed = 11) => {
  const r = mulberry(seed)
  return Array.from(
    { length: n },
    () => '0x' + Array.from({ length: 64 }, () => Math.floor(r() * 16).toString(16)).join(''),
  )
}

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const contrastWithWhite = (rgb: number[]) => {
  const [r, g, b] = rgb.map(toLinear)
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}
const hslHue = ([r, g, b]: number[]) => {
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (!d) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

describe('accent families (0215)', () => {
  // The audit the record states: every hue in every range, not just the shades a few uids land on.
  for (const f of ACCENT_FAMILIES) {
    test(`${f.name} stays in gamut, out of the reserved bands and at 5:1 on white`, () => {
      for (let h = f.hue[0]; h <= f.hue[1]; h += 0.25) {
        const linear = oklchToLinearSrgb(f.l, f.c, h)
        for (const v of linear) {
          expect(v).toBeGreaterThanOrEqual(-0.001)
          expect(v).toBeLessThanOrEqual(1.001)
        }
        const rgb = linear.map((v) => encode(Math.min(1, Math.max(0, v))))
        expect(isReservedHue(hslHue(rgb))).toBe(false)
        expect(contrastWithWhite(rgb)).toBeGreaterThanOrEqual(5)
      }
    })
  }

  test('ranges do not overlap', () => {
    const sorted = [...ACCENT_FAMILIES].sort((a, b) => a.hue[0] - b.hue[0])
    for (let i = 1; i < sorted.length; i++) {
      // Stone is near grey; its hue only warms or cools it, so it may sit over Amber and Olive.
      if (sorted[i].value === 'stone' || sorted[i - 1].value === 'stone') continue
      expect(sorted[i].hue[0]).toBeGreaterThan(sorted[i - 1].hue[1])
    }
  })

  test('a shade is the same for one id, inside its range, and differs between ids', () => {
    const ids = uids(40)
    for (const f of ACCENT_FAMILIES) {
      expect(familyAccent(UID, f.value)).toBe(familyAccent(UID, f.value))
      expect(familyAccent(UID, f.value)).toBe(familyAccent(UID.slice(2).toUpperCase(), f.value))
      for (const id of ids) {
        const h = familyHue(id, f.value)
        expect(h).toBeGreaterThanOrEqual(f.hue[0])
        expect(h).toBeLessThanOrEqual(f.hue[1])
      }
      expect(new Set(ids.map((id) => familyAccent(id, f.value))).size).toBeGreaterThan(5)
    }
  })

  test('shades are lowercase #rrggbb', () => {
    for (const f of ACCENT_FAMILIES) expect(familyAccent(UID, f.value)).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('resolveAccent (0216, 0217)', () => {
  test('a published record without a pick draws its uid colour', () => {
    expect(resolveAccent('publication', { seedUid: UID })).toBe(pubAccentFromSeed(UID))
    expect(resolveAccent('identity', { seedUid: UID })).toBe(identityAccent(UID))
    expect(resolveAccent('portfolio', { seedUid: UID, accent: ACCENT_UID })).toBe(identityAccent(UID))
    expect(PUB_COLORS as readonly string[]).toContain(resolveAccent('publication', { seedUid: UID }))
  })

  test('a picked family draws the uid shade, and the local id shade before the uid exists', () => {
    expect(resolveAccent('identity', { seedUid: UID, seedLocalId: LOCAL, accent: 'teal' })).toBe(
      familyAccent(UID, 'teal'),
    )
    expect(resolveAccent('identity', { seedLocalId: LOCAL, accent: 'teal' })).toBe(
      familyAccent(LOCAL, 'teal'),
    )
  })

  test('a draft draws the family its first Publish will seal', () => {
    const family = draftAccentFamily(LOCAL)
    expect(resolveAccent('publication', { seedLocalId: LOCAL })).toBe(familyAccent(LOCAL, family))
    expect(accentToSealAtFirstPublish({ seedLocalId: LOCAL })).toBe(family)
    // After the first Publish the sealed family holds; only the shade moves.
    expect(resolveAccent('publication', { seedUid: UID, accent: family })).toBe(
      familyAccent(UID, family),
    )
  })

  test('a draft that picked its own colour draws a stand-in from the local id', () => {
    expect(resolveAccent('publication', { seedLocalId: LOCAL, accent: ACCENT_UID })).toBe(
      pubAccentFromSeed(LOCAL),
    )
  })

  test('unknown values draw the default; no id at all draws --ink-2', () => {
    for (const accent of ['#C81E5A', 3, 'magenta', '', null]) {
      expect(resolveAccent('publication', { seedUid: UID, accent })).toBe(pubAccentFromSeed(UID))
    }
    expect(resolveAccent('identity', {})).toBe(NO_SEED_ACCENT)
  })

  test('the identity colour hashes the uid, never the name, and ignores 0x and case', () => {
    expect(identityAccent(UID)).toBe(identityAccent(UID.slice(2).toUpperCase()))
    for (const id of uids(200)) {
      const hue = Number(identityAccent(id).match(/^hsl\(([\d.]+) /)![1])
      expect(isReservedHue(hue)).toBe(false)
    }
  })
})

describe('a local id in seedUid (draft specimens)', () => {
  test('reads as a draft', () => {
    expect(resolveAccent('publication', { seedUid: LOCAL })).toBe(resolveAccent('publication', { seedLocalId: LOCAL }))
    expect(accentToSealAtFirstPublish({ seedUid: LOCAL })).toBe(draftAccentFamily(LOCAL))
    expect(accentOptions('identity', { seedUid: LOCAL })[0].colour).toBeNull()
    expect(seedAccent('identity', { seedUid: LOCAL, data: { accent: 'olive' } })).toBe(familyAccent(LOCAL, 'olive'))
  })
})

describe('accentToSealAtFirstPublish (0217)', () => {
  test('never overwrites a pick, never seals a published record', () => {
    expect(accentToSealAtFirstPublish({ seedLocalId: LOCAL, accent: 'rust' })).toBeNull()
    expect(accentToSealAtFirstPublish({ seedLocalId: LOCAL, accent: ACCENT_UID })).toBeNull()
    expect(accentToSealAtFirstPublish({ seedUid: UID, seedLocalId: LOCAL })).toBeNull()
    expect(accentToSealAtFirstPublish({})).toBeNull()
  })
})

describe('accentOptions', () => {
  test('own colour first, then every family in this record’s shade', () => {
    const opts = accentOptions('portfolio', { seedUid: UID })
    expect(opts.map((o) => o.value)).toEqual([ACCENT_UID, ...ACCENT_FAMILIES.map((f) => f.value)])
    expect(opts[0]).toEqual({ value: ACCENT_UID, name: 'This portfolio’s colour', colour: identityAccent(UID) })
    expect(opts[1].colour).toBe(familyAccent(UID, 'crimson'))
  })

  test('on a draft the own colour cannot be shown yet', () => {
    const opts = accentOptions('publication', { seedLocalId: LOCAL })
    expect(opts[0].colour).toBeNull()
    expect(opts[5].colour).toBe(familyAccent(LOCAL, opts[5].value as 'green'))
  })
})
