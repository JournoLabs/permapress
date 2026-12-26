import { EventObject, fromCallback, }                   from 'xstate'
import { FromCallbackInput, ImportPostMachineContext, } from '~/types/machines'
import { getProcessedHtml, }                            from '~/helpers/html'

// Rewrites relative URLs against the page URL (or the page's own <base href>), the way the browser
// would have resolved them on the page, so path-relative refs and http pages keep their meaning.
// The document leaves with that address as its one <base>: Readability resolves srcset and lazy-load
// addresses itself, and a parsed document's own base is the app's address.
const populateRelativeUrls = (pageUrl: string, html: string): string => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const baseHref = doc.querySelector('base[href]')?.getAttribute('href');
  let baseUrl = pageUrl;
  // As in the browser, a <base href> that isn't a web address is ignored
  if (baseHref && URL.canParse(baseHref, pageUrl)) {
    const resolved = new URL(baseHref, pageUrl);
    if (/^https?:$/.test(resolved.protocol)) baseUrl = resolved.href;
  }

  const resolveUrl = (url: string): string => {
    try {
      return new URL(url, baseUrl).href;
    } catch {
      return url; // Return the original URL if it's invalid
    }
  };

  const refs: [string, string][] = [
    [ 'a[href]', 'href', ],
    [ 'img[src]', 'src', ],
    [ 'link[href]', 'href', ],
    [ 'script[src]', 'src', ],
  ];
  for (const [ selector, attribute, ] of refs) {
    doc.querySelectorAll(selector).forEach((element) => {
      const value = element.getAttribute(attribute);
      if (value) {
        element.setAttribute(attribute, resolveUrl(value));
      }
    });
  }

  doc.querySelectorAll('base').forEach((element) => element.remove());
  const base = doc.createElement('base');
  base.setAttribute('href', baseUrl);
  doc.head.prepend(base);

  // Serialize the updated document back to an HTML string
  return doc.documentElement.outerHTML;
}

export const processHtml = fromCallback<
  EventObject, FromCallbackInput<ImportPostMachineContext>
>(( {
  sendBack,
  input: { context, },
}, ) => {

  const { originalHtml, url, } = context

  if ( !originalHtml ) {
    sendBack( { type : 'processHtmlFailure', }, )
    return
  }

  const _processHtml = async () => {
    const pageUrl = new URL(url, ).href

    const htmlWithUrls = populateRelativeUrls(pageUrl, originalHtml,)
    const result = getProcessedHtml( htmlWithUrls, url, )

    if ( !result ) {
      sendBack( { type : 'processHtmlFailure', }, )
      return
    }

    sendBack( {
      type             : 'processHtmlSuccess',
      processedHtml     : result.processedHtml,
      extractedMetadata : result.metadata,
    }, )
  }

  _processHtml().catch(( err, ) => {
    console.warn('Extracting the imported page failed', err,)
    sendBack( { type : 'processHtmlFailure', }, )
  },)
},)
