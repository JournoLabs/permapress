import { importedImages, type ImportedImages, } from '~/helpers/importedImages'

const wrapHtml = (html: string,): string =>
  html.trim().startsWith('<') && !html.trim().toLowerCase().startsWith('<!doctype')
    ? `<!DOCTYPE html><html><body>${html}</body></html>`
    : html

/** Browsers choose srcset and a picture's sources over src, so the stored copy must be the only one. */
const inlineImage = (img: Element, dataUrl: string,): void => {
  img.setAttribute('src', dataUrl,)
  img.removeAttribute('srcset',)
  img.removeAttribute('sizes',)
  const parent = img.parentElement
  if ( parent?.tagName !== 'PICTURE' ) return
  Array.from(parent.children,).forEach(( child, ) => {
    if ( child.tagName === 'SOURCE' ) child.remove()
  },)
}

/** Inlines the body's images. One that can't be fetched keeps its original addresses. */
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
    if ( dataUrl ) inlineImage(img, dataUrl,)
  },),)

  return body.innerHTML
}
