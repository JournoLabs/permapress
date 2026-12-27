import { EditorProps, }      from '@tiptap/pm/view'
import { startImageUpload, } from './plugins/upload-images'

export const defaultEditorProps: EditorProps = {
  attributes : {
    // The public page's body setting (0180). The measure is PostArticle's.
    class : 'imprint-prose focus:outline-none max-w-[656px]',
  },
  handleDOMEvents : {
    keydown : (_view, event,) => {
      // prevent default event listeners from firing when slash command is active
      if ([ 'ArrowUp', 'ArrowDown', 'Enter', ].includes(event.key,)) {
        const slashCommand = document.querySelector('#slash-command',)
        if (slashCommand) {
          return true
        }
      }
    },
  },
  handlePaste : (view, event,) => {
    if (
      event.clipboardData &&
      event.clipboardData.files &&
      event.clipboardData.files[0]
    ) {
      event.preventDefault()
      const file = event.clipboardData.files[0]
      const { from, to, } = view.state.selection

      startImageUpload(file, view, from, to,)
      return true
    }
    return false
  },
  handleDrop : (view, event, _slice, moved,) => {
    if (
      !moved &&
      event.dataTransfer &&
      event.dataTransfer.files &&
      event.dataTransfer.files[0]
    ) {
      event.preventDefault()
      const file = event.dataTransfer.files[0]
      const coordinates = view.posAtCoords({
        left : event.clientX,
        top  : event.clientY,
      },)
      // posAtCoords is null off the document; the image then goes at the top.
      startImageUpload(file, view, coordinates?.pos ?? 0,)
      return true
    }
    return false
  },
}

export const readOnlyEditorProps: EditorProps = {
  attributes : {
    // The public page's body setting (0180). The measure is PostArticle's.
    class : 'imprint-prose focus:outline-none max-w-[656px]',
  },
}
