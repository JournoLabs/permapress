export type ImageDataReturn = {
  dataUrl: string
  blob: Blob
}

export const convertImageToDataUrl = async (
  url: string,
): Promise<ImageDataReturn> => {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Image request failed: ${response.status}`)
  }
  // Only inline images: an error page or sign-in interstitial served with 200 is not one
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('image/')) {
    throw new Error(`Not an image: ${contentType || 'no content type'}`)
  }
  const blob = await response.blob()

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = (): void =>
      resolve({
        dataUrl: reader.result as string,
        blob,
      })
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

/**
 * What an image src is, for the feature image: a base64 image data URL (svg+xml included), or a
 * URL fetch can read (http, https, blob; any host). Null for anything else, a relative src too.
 */
export const getImageDataType = (src: string,): 'base64' | 'url' | null => {
  if (/^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/i.test(src,)) return 'base64'
  try {
    if ([ 'http:', 'https:', 'blob:', ].includes(new URL(src,).protocol,)) return 'url'
  } catch {
    // Not an absolute URL
  }
  return null
}

/**
 * A data URL for the feature image from the body's first image src: a data URL as it is, a URL
 * fetched and inlined. Undefined when it can't be had (CORS, offline, not an image); never throws,
 * so a save waiting on it still writes the body (G10-06).
 */
export const featureImageFromSrc = async (src: string,): Promise<string | undefined> => {
  const type = getImageDataType(src,)
  if (type === 'base64') return src
  if (type !== 'url') return undefined
  try {
    return (await convertImageToDataUrl(src,)).dataUrl
  } catch (err) {
    console.warn('Feature image not inlined', err,)
    return undefined
  }
}

/**
 * Whether a `SeedImage` error is one it handles itself. When an Arweave gateway URL fails, SeedImage
 * moves to the next gateway and then calls the caller's `onError`; a fallback set there would hide
 * the image the next gateway serves. Only a local file or blob failing is the caller's to handle.
 */
export function seedImageRetriesGateway(event: { currentTarget: { src: string } }): boolean {
  return /^https?:/i.test(event.currentTarget.src)
}
