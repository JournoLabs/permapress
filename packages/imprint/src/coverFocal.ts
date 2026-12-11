/**
 * A banner photograph's focal point and scale (0072, 0279). The source bytes stay in `coverImage`;
 * this says which part of them the band shows. Sealed as text, `x y scale`: x and y in 0–1, scale
 * in 1–`MAX_COVER_SCALE`. Absent or unreadable is the centre at 1, as it was before it was sealed.
 *
 * The point is drawn as `object-position: x% y%` under `object-fit: cover`, and the scale as
 * `transform: scale(s)` about that same point. The image's point (x, y) then sits at (x, y) of the
 * band at any band size and any scale, so one sealed value serves every height and width.
 */

export type CoverFocal = { x: number; y: number; scale: number }

export const COVER_CENTRE: CoverFocal = { x: 0.5, y: 0.5, scale: 1 }

/** "A little scale" (0072). */
export const MAX_COVER_SCALE = 1.5

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function parseCoverFocal(value: unknown): CoverFocal {
  if (typeof value !== 'string') return COVER_CENTRE
  const parts = value.trim().split(/\s+/).map(Number)
  if (parts.length < 2 || parts.length > 3 || parts.some((n) => !Number.isFinite(n))) return COVER_CENTRE
  const [x, y, scale = 1] = parts
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1), scale: clamp(scale, 1, MAX_COVER_SCALE) }
}

const round = (n: number, places: number) => Number(n.toFixed(places))

export function formatCoverFocal(f: CoverFocal): string {
  return `${round(clamp(f.x, 0, 1), 3)} ${round(clamp(f.y, 0, 1), 3)} ${round(clamp(f.scale, 1, MAX_COVER_SCALE), 2)}`
}

export const isCoverCentre = (f: CoverFocal): boolean =>
  formatCoverFocal(f) === formatCoverFocal(COVER_CENTRE)

/** The `coverFocal` sealed on a record's data, under either name a reader may give it. */
export const sealedCoverFocal = (data: Record<string, unknown>): unknown => data.coverFocal ?? data.cover_focal

/** CSS for the cover `<img>`, which fills the band. Plain strings, for React and satori alike. */
export function coverFocalStyle(f: CoverFocal): {
  objectFit: 'cover'
  objectPosition: string
  transform?: string
  transformOrigin?: string
} {
  const at = `${round(f.x * 100, 1)}% ${round(f.y * 100, 1)}%`
  return f.scale === 1
    ? { objectFit: 'cover', objectPosition: at }
    : { objectFit: 'cover', objectPosition: at, transform: `scale(${f.scale})`, transformOrigin: at }
}

export type CoverBox = { width: number; height: number; naturalWidth: number; naturalHeight: number }

/**
 * The point after dragging the photograph by (dx, dy) screen pixels, so the part under the pointer
 * stays under it. Kept in 0–1, which keeps the band covered at any scale. An axis the photograph
 * doesn't overflow doesn't move.
 */
export function panCoverFocal(f: CoverFocal, dx: number, dy: number, box: CoverBox): CoverFocal {
  if (!box.naturalWidth || !box.naturalHeight) return f
  const fit = Math.max(box.width / box.naturalWidth, box.height / box.naturalHeight) * f.scale
  const overflowX = box.naturalWidth * fit - box.width
  const overflowY = box.naturalHeight * fit - box.height
  return {
    ...f,
    x: overflowX > 0.5 ? clamp(f.x - dx / overflowX, 0, 1) : f.x,
    y: overflowY > 0.5 ? clamp(f.y - dy / overflowY, 0, 1) : f.y,
  }
}
