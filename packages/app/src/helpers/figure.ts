import {
  DOMNode,
  mergeAttributes,
  Node,
  nodeInputRule,
}                            from '@tiptap/core'
import { Fragment, Schema, } from '@tiptap/pm/model'

export interface FigureOptions {
  HTMLAttributes: Record<string, any>
}

// The markdown image just typed: `![alt](src "title")` at the cursor. The outer group is the
// text nodeInputRule replaces; Tiptap's Image rule takes the same pattern after a space or at
// the start of a block, so this one fires after other text.
export const inputRegex = /(!\[(.+|:?)]\((\S+)(?:(?:\s+)["'](\S+)["'])?\))$/

/**
 * Whether the node can hold what this `<figure>` holds: one image and its caption. A lazy image's
 * noscript copy isn't a second one.
 */
const isImageFigure = (figure: HTMLElement,): boolean => {
  if (figure.querySelector('table, pre, blockquote, figure',)) return false
  const images = Array.from(figure.querySelectorAll('img',),)
  const shown = images.filter((image,) => !image.closest('noscript',),)
  return (shown.length ? shown : images).length === 1
}

export const Figure = Node.create<FigureOptions>({
  name : 'figure',

  addOptions () {
    return {
      HTMLAttributes : {},
    }
  },

  group : 'block',

  content : 'inline*',

  draggable : true,

  isolating : true,

  addAttributes () {
    return {
      src : {
        default   : null,
        parseHTML : (element,) => element.querySelector('img',)?.getAttribute('src',),
      },

      alt : {
        default   : null,
        parseHTML : (element,) => element.querySelector('img',)?.getAttribute('alt',),
      },

      title : {
        default   : null,
        parseHTML : (element,) => element.querySelector('img',)?.getAttribute('title',),
      },
    }
  },

  parseHTML () {
    return [
      {
        tag            : 'figure',
        // Any other figure is no node: its children parse as blocks, the caption as a paragraph.
        getAttrs       : (element,) => (isImageFigure(element as HTMLElement,) ? null : false),
        contentElement : 'figcaption',
        getContent     : (node: DOMNode, schema: Schema,): Fragment => {

          const element = node as HTMLElement

          const img = element.querySelector('img',)

          let captionContent = ''
          const figcaption = element.querySelector('figcaption',)
          if (figcaption) {
            captionContent = figcaption.textContent?.trim() ?? ''
          } else if (img) {
            captionContent = img.getAttribute('alt',) || img.getAttribute('title',) || ''
          }

          // Return only the caption content (inline). The figure node is created by the parser
          // from the tag; attrs (src, alt, title) come from addAttributes.parseHTML.
          // Returning a figure node here would create figure>figure and duplicate the image.
          return Fragment.from(schema.text(captionContent || '\u200B',))
        },
      },
    ]
  },

  renderHTML ({ HTMLAttributes, },) {
    return [
      'figure', this.options.HTMLAttributes,
      [ 'img', mergeAttributes(HTMLAttributes, { draggable : false, contenteditable : false, },), ],
      [ 'figcaption', 0, ],
    ]
  },

  addInputRules () {
    return [
      nodeInputRule({
        find          : inputRegex,
        type          : this.type,
        getAttributes : (match,) => {
          const [ , , alt, src, title, ] = match

          return { src, alt, title, }
        },
      },),
    ]
  },
},)
