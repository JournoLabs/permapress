import { fnv } from './bandStyles'

/** Locked publication accents — decisions 0040 / 0087 / 0090. */
export const PUB_COLORS = [
  '#0D7E57',
  '#C81E5A',
  '#5A45D6',
  '#A8620E',
  '#3F5414',
  '#4E4B45',
] as const

/** Seal — decision 0011. */
export const SEAL_HUE = { min: 190, max: 225 } as const
/** `--press` — decision 0090. */
export const PRESS_HUE = { min: 275, max: 310 } as const

export const isReservedHue = (h: number): boolean => {
  const hue = ((h % 360) + 360) % 360
  return (
    (hue >= SEAL_HUE.min && hue <= SEAL_HUE.max) ||
    (hue >= PRESS_HUE.min && hue <= PRESS_HUE.max)
  )
}

/** Wrap around reserved bands. Do not clamp — clamping piles names on the boundary. */
export const skipReservedHue = (h: number): number => {
  let hue = ((h % 360) + 360) % 360
  let guard = 0
  while (isReservedHue(hue) && guard++ < 24) {
    hue = (hue + 30) % 360
  }
  return hue
}

export const hueOf = (s: string): number => {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) % 360
  }
  return h
}

/** Strip leading `0x` and lowercase — decision 0087 / 0083. */
export const normalizeSeedUid = (seedUid: string): string => {
  const trimmed = seedUid.trim().toLowerCase()
  return trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed
}

/**
 * Publication accent from the full seed uid — decision 0087.
 * Never pass a name, slug, or local id.
 */
export const pubAccentFromSeed = (seedUid: string | null | undefined): string => {
  if (!seedUid) return PUB_COLORS[5]
  const normalized = normalizeSeedUid(seedUid)
  if (!normalized) return PUB_COLORS[5]
  return PUB_COLORS[hueOf(normalized) % PUB_COLORS.length]
}

/**
 * Identity and portfolio ground from the seed uid — decisions 0021, 0216. A name is never hashed
 * for colour.
 */
export const identityAccent = (seedId: string | null | undefined): string =>
  `hsl(${skipReservedHue(hueOf(normalizeSeedUid(seedId ?? '') || '?'))} 62% 40%)`

/** A writer the feed names who has no identity seed yet: initials on `--ink-2` (0216). */
export const NO_SEED_ACCENT = '#536471'

/**
 * The accent families — decisions 0215, 0216. Each is a fixed OKLCH lightness and chroma over a hue
 * range, audited across the whole range for sRGB gamut, both reserved bands and 5:1 against a white
 * initial (`accent.test.ts`). The record's id picks the hue inside the range. Never edit a shipped
 * family: sealed values keep drawing it.
 */
export const ACCENT_FAMILIES = [
  { value: 'crimson', name: 'Crimson', l: 0.545, c: 0.2, hue: [4, 16] },
  { value: 'rust', name: 'Rust', l: 0.53, c: 0.14, hue: [27, 41] },
  { value: 'amber', name: 'Amber', l: 0.54, c: 0.11, hue: [55, 71] },
  { value: 'olive', name: 'Olive', l: 0.414, c: 0.092, hue: [114, 138] },
  { value: 'green', name: 'Green', l: 0.526, c: 0.1, hue: [150, 170] },
  { value: 'teal', name: 'Teal', l: 0.52, c: 0.08, hue: [178, 194] },
  { value: 'violet', name: 'Violet', l: 0.504, c: 0.2, hue: [274, 290] },
  { value: 'plum', name: 'Plum', l: 0.5, c: 0.15, hue: [340, 352] },
  { value: 'stone', name: 'Stone', l: 0.414, c: 0.012, hue: [45, 125] },
] as const

export type AccentFamily = (typeof ACCENT_FAMILIES)[number]['value']
export type AccentKind = 'publication' | 'identity' | 'portfolio'

/** The sealed `accent` for the record's own colour; it draws the same default as an absent value (0216, 0230). */
export const ACCENT_UID = 'uid'

export const isAccentFamily = (value: unknown): value is AccentFamily =>
  ACCENT_FAMILIES.some((f) => f.value === value)

/** OKLCH to linear sRGB, unclamped, so the audit can see a colour outside the gamut. */
export const oklchToLinearSrgb = (l: number, c: number, h: number): [number, number, number] => {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
}

/** OKLCH to a lowercase `#rrggbb`. */
export const oklchToHex = (l: number, c: number, h: number): string =>
  '#' +
  oklchToLinearSrgb(l, c, h)
    .map((v) => {
      const x = Math.min(1, Math.max(0, v))
      const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055
      return Math.round(g * 255)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

/** The hue a record draws inside a family: set by its id, so two records rarely share a shade. */
export const familyHue = (seedId: string, family: AccentFamily): number => {
  const f = ACCENT_FAMILIES.find((x) => x.value === family)!
  const u = fnv(normalizeSeedUid(seedId) + ':' + family) / 2 ** 32
  return f.hue[0] + u * (f.hue[1] - f.hue[0])
}

/** A record's shade of a family. `seedId` is the seed uid, or the local id while a draft (0217). */
export const familyAccent = (seedId: string, family: AccentFamily): string => {
  const f = ACCENT_FAMILIES.find((x) => x.value === family)!
  return oklchToHex(f.l, f.c, familyHue(seedId, family))
}

/** The family a draft draws until its owner picks one, and its first Publish seals (0217). */
export const draftAccentFamily = (seedLocalId: string): AccentFamily =>
  ACCENT_FAMILIES[hueOf(normalizeSeedUid(seedLocalId)) % ACCENT_FAMILIES.length].value

/**
 * A seed uid as EAS writes it: `0x` and 64 hex digits, not all zeros. The same rule as Seed's
 * `isValidEasAttestationUid`; anything else, a local id included, is not a uid.
 */
export const isSeedUid = (id: unknown): id is string =>
  typeof id === 'string' && /^0x[0-9a-f]{64}$/i.test(id.trim()) && !/^0x0{64}$/i.test(id.trim())

export type AccentInput = {
  /**
   * Absent until the first Publish; a record without one is a draft. A local id here is read as one,
   * since specimens of a draft carry `seedUid || seedLocalId`.
   */
  seedUid?: string | null
  seedLocalId?: string | null
  /** The sealed or edited `accent`: a family, `uid`, or absent. Anything else draws the default. */
  accent?: unknown
}

/**
 * The colour a record draws — decisions 0087, 0215, 0216, 0217. A picked family is the record's
 * shade of it. Otherwise a published record draws its uid's colour; a draft draws the family its
 * first Publish will seal, or, if its owner picked `uid`, a stand-in from the local id until the
 * uid exists.
 */
export const resolveAccent = (
  kind: AccentKind,
  { seedUid, seedLocalId, accent }: AccentInput,
): string => {
  const uid = isSeedUid(seedUid) ? seedUid : null
  const local = seedLocalId || (!uid && seedUid) || null
  const id = uid ?? (local && normalizeSeedUid(local) ? local : null)
  if (!id) return NO_SEED_ACCENT
  if (isAccentFamily(accent)) return familyAccent(id, accent)
  if (!uid && accent !== ACCENT_UID) return familyAccent(id, draftAccentFamily(id))
  return kind === 'publication' ? pubAccentFromSeed(id) : identityAccent(id)
}

/**
 * The `accent` a `beforePublish` step seals on a record's first Publish, or `null` when there is
 * nothing to seal: the record has a uid already, or its owner set `accent` (0217).
 */
export const accentToSealAtFirstPublish = ({
  seedUid,
  seedLocalId,
  accent,
}: AccentInput): AccentFamily | null => {
  if (isSeedUid(seedUid)) return null
  if (accent != null && accent !== '') return null
  const local = seedLocalId || seedUid
  if (!local || !normalizeSeedUid(local)) return null
  return draftAccentFamily(local)
}

export type AccentOption = {
  /** The value to store in `accent`. */
  value: AccentFamily | typeof ACCENT_UID
  name: string
  /** `null` for the record's own colour on a draft: it is set by the uid at the first Publish. */
  colour: string | null
}

const OWN_COLOUR: Record<AccentKind, string> = {
  publication: 'This title’s colour',
  identity: 'This identity’s colour',
  portfolio: 'This portfolio’s colour',
}

/** The Colour row: the record's own colour, then its shade of each family (0215, 0216, 0217). */
export const accentOptions = (
  kind: AccentKind,
  { seedUid, seedLocalId }: Omit<AccentInput, 'accent'>,
): AccentOption[] => {
  const uid = isSeedUid(seedUid) ? seedUid : null
  const id = uid ?? (seedLocalId || seedUid || '')
  return [
    {
      value: ACCENT_UID,
      name: OWN_COLOUR[kind],
      colour: uid ? resolveAccent(kind, { seedUid: uid, accent: ACCENT_UID }) : null,
    },
    ...ACCENT_FAMILIES.map((f) => ({
      value: f.value,
      name: f.name,
      colour: id ? familyAccent(id, f.value) : null,
    })),
  ]
}

/** A seed's colour from its sealed `accent` (0216). Works for a draft's specimen too. */
export const seedAccent = (
  kind: AccentKind,
  seed: { seedUid?: string | null; seedLocalId?: string | null; data: Record<string, unknown> },
): string => resolveAccent(kind, { seedUid: seed.seedUid, seedLocalId: seed.seedLocalId, accent: seed.data.accent })

export const markLetter = (title: string): string => {
  const t = title.replace(/^(the|a|an)\s+/i, '').trim()
  return (t[0] || '?').toUpperCase()
}

export const initials = (name: string): string =>
  name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
