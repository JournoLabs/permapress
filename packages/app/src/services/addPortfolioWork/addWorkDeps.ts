import { readPortfolioClip, writePortfolioClip } from '~/helpers/portfolioClipFields'
import { resolveMediaAbsoluteUrl } from '~/helpers/permapressApi'
import { fetchPortfolioImages, resolvePortfolioUrl, type PortfolioImagesResponse } from '~/helpers/portfolioApi'
import { platformIconPng } from '~/helpers/platformIcons'
import { PORTFOLIO_FILE_MAX_BYTES, type FileKind } from '~/helpers/portfolioWork'
import type { AddWorkDeps, MediaFacts } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { runAccess } from '~/services/runs/runAccess'

const MEASURE_TIMEOUT_MS = 5000

/** Width and height of an image, or the duration of audio, where the browser can read them. */
async function measureMedia(blob: Blob, kind: FileKind): Promise<MediaFacts> {
  try {
    if (kind === 'image') {
      const bitmap = await createImageBitmap(blob)
      const facts = { width: bitmap.width, height: bitmap.height }
      bitmap.close()
      return facts
    }
    if (kind === 'audio') {
      const src = URL.createObjectURL(blob)
      try {
        const duration = await new Promise<number>((resolve, reject) => {
          const audio = new Audio()
          const timer = setTimeout(() => reject(new Error('timed out')), MEASURE_TIMEOUT_MS)
          audio.preload = 'metadata'
          audio.onloadedmetadata = () => {
            clearTimeout(timer)
            resolve(audio.duration)
          }
          audio.onerror = () => {
            clearTimeout(timer)
            reject(new Error('unreadable audio'))
          }
          audio.src = src
        })
        return { duration }
      } finally {
        URL.revokeObjectURL(src)
      }
    }
  } catch {
    // A fact we can't read is left out, not guessed (principle 14).
  }
  return {}
}

/** Bytes a data URL holds, from its base64 length. */
function dataUrlBytes(src: string): number {
  const comma = src.indexOf(',')
  if (comma < 0) return 0
  return Math.floor(((src.length - comma - 1) * 3) / 4)
}

/** Leaves out of a copy each embedded image over the cap, which couldn't publish yet either. */
function trimCopy(html: string, maxBytes: number): { html: string; dropped: number } {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let dropped = 0
  for (const img of Array.from(doc.querySelectorAll('img[src^="data:"]'))) {
    if (dataUrlBytes(img.getAttribute('src') ?? '') > maxBytes) {
      img.remove()
      dropped += 1
    }
  }
  return dropped ? { html: doc.body.innerHTML, dropped } : { html, dropped }
}

async function fetchMedia(path: string): Promise<Blob> {
  const res = await fetch(resolveMediaAbsoluteUrl(path))
  if (!res.ok) throw new Error(`Media fetch failed (${res.status})`)
  return res.blob()
}

// One sign-in per batch, not one per link.
let session: Promise<string | null> | null = null

async function signedIn(prompt: boolean): Promise<string | null> {
  if (runAccess.billingToken) return runAccess.billingToken
  if (!prompt) return null
  session ??= runAccess.ensureBillingSession().finally(() => {
    session = null
  })
  return session
}

/** Outside any component: a run resumed on a later load has no page to take these from. */
export const addWorkDeps: AddWorkDeps = {
  resolve: async (url, { prompt }) => {
    const jwt = await signedIn(prompt)
    return jwt ? resolvePortfolioUrl(jwt, url, PORTFOLIO_FILE_MAX_BYTES) : null
  },
  fetchMedia,
  write: writePortfolioClip,
  read: readPortfolioClip,
  measure: measureMedia,
  platformIcon: platformIconPng,
  trimCopy,
  now: () => new Date().toISOString(),
  maxFileBytes: PORTFOLIO_FILE_MAX_BYTES,
}

/**
 * *Change image* (0266): the images the clip's page offers, fetched only when the author asks.
 * Null when they don't sign in.
 */
export async function fetchImageCandidates(url: string): Promise<PortfolioImagesResponse | null> {
  const jwt = await signedIn(true)
  return jwt ? fetchPortfolioImages(jwt, url, PORTFOLIO_FILE_MAX_BYTES) : null
}
