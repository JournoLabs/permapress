
const FLATTEN_WRAPPER_TAGS = new Set(['DIV', 'ARTICLE', 'SECTION', 'HEADER',])

export const flattenReadabilityContent = (htmlContent: string,): string => {
  const parser = new DOMParser()
  const doc = parser.parseFromString(htmlContent, 'text/html',)
  const body = doc.body
  if ( !body ) return ''

  const parts: string[] = []

  const flattenElement = (element: HTMLElement,): void => {
    Array.from(element.childNodes,).forEach((child,) => {
      if (child.nodeType === child.ELEMENT_NODE) {
        const el = child as HTMLElement
        if (FLATTEN_WRAPPER_TAGS.has(el.tagName,)) {
          flattenElement(el,)
        } else {
          parts.push(el.outerHTML,)
        }
      } else if (child.nodeType === child.TEXT_NODE) {
        const text = child.textContent
        if ( text ) parts.push(text,)
      }
    },)
  }

  flattenElement(body,)
  return parts.join('',)
}
