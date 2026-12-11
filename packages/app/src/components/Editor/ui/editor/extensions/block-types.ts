import { ChainedCommands, Editor, } from '@tiptap/core'
import {
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  LucideIcon,
  Text,
  TextQuote,
} from 'lucide-react'

export interface BlockType {
  title: string
  /** Shown under the title in the slash menu. */
  description: string
  searchTerms: string[]
  icon: LucideIcon
  /** Turns the current block into this type on a chain the menu has started (focus, deleteRange). */
  apply: (chain: ChainedCommands,) => ChainedCommands
  isActive: (editor: Editor,) => boolean
}

/**
 * The block types the slash menu and the bubble menu's node selector both offer (G10-11). No to-do
 * list: publishing strips its checkboxes and data-checked (0175), so it would publish as bullets.
 */
export const blockTypes: BlockType[] = [
  {
    title       : 'Text',
    description : 'Just start typing with plain text.',
    searchTerms : [ 'p', 'paragraph', ],
    icon        : Text,
    apply       : (chain,) => chain.toggleNode('paragraph', 'paragraph',),
    isActive    : (editor,) =>
      editor.isActive('paragraph',) &&
      !editor.isActive('bulletList',) &&
      !editor.isActive('orderedList',),
  },
  {
    title       : 'Heading 1',
    description : 'Big section heading.',
    searchTerms : [ 'title', 'big', 'large', ],
    icon        : Heading1,
    apply       : (chain,) => chain.setNode('heading', { level : 1, },),
    isActive    : (editor,) => editor.isActive('heading', { level : 1, },),
  },
  {
    title       : 'Heading 2',
    description : 'Medium section heading.',
    searchTerms : [ 'subtitle', 'medium', ],
    icon        : Heading2,
    apply       : (chain,) => chain.setNode('heading', { level : 2, },),
    isActive    : (editor,) => editor.isActive('heading', { level : 2, },),
  },
  {
    title       : 'Heading 3',
    description : 'Small section heading.',
    searchTerms : [ 'subtitle', 'small', ],
    icon        : Heading3,
    apply       : (chain,) => chain.setNode('heading', { level : 3, },),
    isActive    : (editor,) => editor.isActive('heading', { level : 3, },),
  },
  {
    title       : 'Bullet List',
    description : 'Create a simple bullet list.',
    searchTerms : [ 'unordered', 'point', ],
    icon        : List,
    apply       : (chain,) => chain.toggleBulletList(),
    isActive    : (editor,) => editor.isActive('bulletList',),
  },
  {
    title       : 'Numbered List',
    description : 'Create a list with numbering.',
    searchTerms : [ 'ordered', ],
    icon        : ListOrdered,
    apply       : (chain,) => chain.toggleOrderedList(),
    isActive    : (editor,) => editor.isActive('orderedList',),
  },
  {
    title       : 'Quote',
    description : 'Capture a quote.',
    searchTerms : [ 'blockquote', ],
    icon        : TextQuote,
    apply       : (chain,) => chain.toggleNode('paragraph', 'paragraph',).toggleBlockquote(),
    isActive    : (editor,) => editor.isActive('blockquote',),
  },
  {
    title       : 'Code',
    description : 'Capture a code snippet.',
    searchTerms : [ 'codeblock', ],
    icon        : Code,
    apply       : (chain,) => chain.toggleCodeBlock(),
    isActive    : (editor,) => editor.isActive('codeBlock',),
  },
]
