import StarterKit         from '@tiptap/starter-kit'
import HorizontalRule     from '@tiptap/extension-horizontal-rule'
import TiptapLink         from '@tiptap/extension-link'
import TiptapImage        from '@tiptap/extension-image'
import Placeholder        from '@tiptap/extension-placeholder'
import TiptapUnderline    from '@tiptap/extension-underline'
import TextStyle          from '@tiptap/extension-text-style'
import { Color, }         from '@tiptap/extension-color'
import TaskItem           from '@tiptap/extension-task-item'
import TaskList           from '@tiptap/extension-task-list'
import Highlight          from '@tiptap/extension-highlight'
import SlashCommand       from './slash-command'
import { Extension, InputRule, } from '@tiptap/core'
import UploadImagesPlugin from '../plugins/upload-images'
import CustomKeymap       from './custom-keymap'
import DragAndDrop        from './drag-and-drop'
import { Figure, }        from '~/helpers/figure'

/**
 * The schema a post body is parsed with. Read-only and editing views share it, so the read-only
 * view keeps every element the edit view shows (G10-08).
 */
export const contentExtensions = [
  StarterKit.configure({
    code : {
      HTMLAttributes : {
        spellcheck : 'false',
      },
    },
    horizontalRule : false,
    dropcursor     : {
      color : 'var(--ink)',
      width : 2,
    },
    gapcursor : false,
  },),
  // patch to fix horizontal rule bug: https://github.com/ueberdosis/tiptap/pull/3859#issuecomment-1536799740
  HorizontalRule.extend({
    addInputRules () {
      return [
        new InputRule({
          find    : /^(?:---|—-|___\s|\*\*\*\s)$/,
          handler : ({ state, range, },) => {
            const attributes = {}

            const { tr, } = state
            const start = range.from
            const end = range.to

            tr.insert(start - 1, this.type.create(attributes,),).delete(
              tr.mapping.map(start,),
              tr.mapping.map(end,),
            )
          },
        },),
      ]
    },
  },),
  TiptapLink,
  TiptapImage.extend({
    // The image resizer writes the new size here; Image itself has only src, alt and title.
    addAttributes () {
      return {
        ...this.parent?.(),
        width  : { default : null, },
        height : { default : null, },
      }
    },
  },).configure({
    allowBase64    : true,
  },),
  TiptapUnderline,
  TextStyle,
  Color,
  Highlight.configure({
    multicolor : true,
  },),
  // Loaded so imported to-do lists keep their items, but not offered: publishing strips the
  // checkboxes and data-checked (0175). No Mod-Shift-9 and no `[ ] ` rule to start one.
  TaskList.extend({
    addKeyboardShortcuts () {
      return {}
    },
  },),
  TaskItem.extend({
    addInputRules () {
      return []
    },
  },).configure({
    nested : true,
  },),
  Figure,
]

const UploadImages = Extension.create({
  name : 'uploadImages',
  addProseMirrorPlugins () {
    return [ UploadImagesPlugin(), ]
  },
},)

/** contentExtensions plus what only editing needs. */
export const defaultExtensions = [
  ...contentExtensions,
  UploadImages,
  Placeholder.configure({
    placeholder : ({ node, },) => {
      if (node.type.name === 'heading') {
        return `Heading ${node.attrs.level}`
      }
      return 'Press \'/\' for commands'
    },
    includeChildren : true,
  },),
  SlashCommand,
  CustomKeymap,
  DragAndDrop,
]
