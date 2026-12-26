import { importedImages, type ImportedImages, } from '~/helpers/importedImages'

const wrapHtml = (html: string,): string =>
  html.trim().startsWith('<') && !html.trim().toLowerCase().startsWith('<!doctype')
    ? `<!DOCTYPE html><html><body>${html}</body></html>`
    : html

/** Inlines the body's images. One that can't be fetched keeps its original src. */
export const materializeImportedHtmlImages = async (
  html: string,
  baseUrl: string,
  images: ImportedImages = importedImages(),
): Promise<string> => {
  const parser = new DOMParser()
  const doc = parser.parseFromString(wrapHtml(html,), 'text/html',)
  const body = doc.body
  if ( !body ) return html

  const imgs = Array.from(body.querySelectorAll('img[src]',),)
  await Promise.all(imgs.map(async ( img, ) => {
    const src = img.getAttribute('src',)
    if ( !src || src.startsWith('data:',) || src.startsWith('blob:',) ) return
    if ( !URL.canParse(src, baseUrl,) ) return

    const dataUrl = await images(new URL(src, baseUrl,).href,)
    if ( dataUrl ) img.setAttribute('src', dataUrl,)
  },),)

  return body.innerHTML
}
