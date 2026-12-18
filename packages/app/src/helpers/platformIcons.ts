import { platformForUrl } from '@permapress/imprint'
import { PLATFORM_ICON_EDGE } from '~/services/addPortfolioWork/addPortfolioWorkRun'

/**
 * Platform marks for a clip's image (0318). Each is the platform's own black file, drawn unchanged
 * on transparent into a square PNG that is written like any picked image. Nothing records which
 * mark it was.
 */

/** The PNG's edge. An icon pick is kept square at this edge, so the card contains it (0210). */
export const ICON_EDGE = PLATFORM_ICON_EDGE

/** Clear space around the mark on each side, as a share of the edge. */
const CLEAR_SPACE = 0.125

/** Mark file name → bundled URL, from a module loaded on first use. */
export async function loadPlatformMarks(): Promise<Record<string, string>> {
  return (await import('~/helpers/platformMarkSet')).PLATFORM_MARKS
}

/** Where a `w` × `h` mark sits in the square: contained in the space inside the clear space, centred. */
export function markRect(w: number, h: number, edge = ICON_EDGE): { x: number; y: number; w: number; h: number } {
  const room = edge * (1 - 2 * CLEAR_SPACE)
  const scale = room / Math.max(w, h)
  const dw = w * scale
  const dh = h * scale
  return { x: (edge - dw) / 2, y: (edge - dh) / 2, w: dw, h: dh }
}

/** The mark at `src` on transparent as an `edge` × `edge` PNG, drawn by the browser's canvas. */
export async function renderMarkPng(src: string, edge = ICON_EDGE): Promise<Blob> {
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = edge
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No 2D canvas to draw the mark')
  const r = markRect(img.naturalWidth, img.naturalHeight, edge)
  ctx.drawImage(img, r.x, r.y, r.w, r.h)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The mark could not be drawn'))), 'image/png'),
  )
}

/** The PNG of a link's platform mark, or null when its host isn't listed. */
export async function platformIconPng(url: string): Promise<Blob | null> {
  const platform = platformForUrl(url)
  if (!platform) return null
  const src = (await loadPlatformMarks())[platform.mark]
  return src ? renderMarkPng(src) : null
}
