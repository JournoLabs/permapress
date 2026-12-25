import { convertImageToDataUrl } from '~/helpers/image'

/** How many of a page's images Bring in fetches at once. */
export const IMAGE_FETCH_LIMIT = 4

/** The image at an absolute address as a data URL, or null when it can't be had. Never rejects. */
export type ImportedImages = (url: string) => Promise<string | null>

/**
 * One import's images: at most `IMAGE_FETCH_LIMIT` fetched at a time, and each address once, whether
 * the body uses it twice or it is the feature image too. A failure isn't retried within the import.
 */
export function importedImages(): ImportedImages {
  const byUrl = new Map<string, Promise<string | null>>()
  const waiting: (() => void)[] = []
  let running = 0

  const fetchImage = async (url: string): Promise<string | null> => {
    if (running < IMAGE_FETCH_LIMIT) running += 1
    // The fetch that finishes hands its place over, so `running` doesn't change.
    else await new Promise<void>((resolve) => waiting.push(resolve))
    try {
      return (await convertImageToDataUrl(url)).dataUrl
    } catch {
      // CORS, 404, offline or not an image.
      return null
    } finally {
      const next = waiting.shift()
      if (next) next()
      else running -= 1
    }
  }

  return (url) => {
    const known = byUrl.get(url)
    if (known) return known
    const image = fetchImage(url)
    byUrl.set(url, image)
    return image
  }
}
