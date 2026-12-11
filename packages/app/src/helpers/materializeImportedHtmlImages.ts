import { convertImageToDataUrl, } from '~/helpers/image'

const wrapHtml = (html: string,): string =>
  html.trim().startsWith('<') && !html.trim().toLowerCase().startsWith('<!doctype')
    ? `<!DOCTYPE html><html><body>${html}</body></html>`
    : html

export const materializeImportedHtmlImages = async (
  html: string,
  baseUrl: string,
): Promise<string> => {
  const parser = new DOMParser()
  const doc = parser.parseFromString(wrapHtml(html,), 'text/html',)
  const body = doc.body
  if ( !body ) return html

  const imgs = Array.from(body.querySelectorAll('img[src]',),)
  for ( const img of imgs ) {
    const src = img.getAttribute('src',)
    if ( !src || src.startsWith('data:',) || src.startsWith('blob:',) ) continue

    try {
      const resolved = new URL(src, baseUrl,).href
      const { dataUrl, } = await convertImageToDataUrl(resolved,)
      img.setAttribute('src', dataUrl,)
    } catch {
      // Keep original src when fetch fails (CORS, 404, etc.)
    }
  }

  return body.innerHTML
}
