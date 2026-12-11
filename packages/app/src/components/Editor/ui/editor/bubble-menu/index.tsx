import { BubbleMenu, BubbleMenuProps, isNodeSelection, } from '@tiptap/react'
import { FC, useState, }                                 from 'react'
import {
  BoldIcon,
  ItalicIcon,
  UnderlineIcon,
  StrikethroughIcon,
  CodeIcon,
} from 'lucide-react'
import { NodeSelector, }  from './node-selector'
import { LinkSelector, }  from './link-selector'

export interface BubbleMenuItem {
  name: string
  isActive: () => boolean
  command: () => void
  icon: typeof BoldIcon
}

type EditorBubbleMenuProps = Omit<BubbleMenuProps, 'children'>;

export const EditorBubbleMenu: FC<EditorBubbleMenuProps> = (props,) => {
  const items: BubbleMenuItem[] = [
    {
      name     : 'bold',
      isActive : () => props.editor.isActive('bold',),
      command  : () => props.editor.chain().focus().toggleBold().run(),
      icon     : BoldIcon,
    },
    {
      name     : 'italic',
      isActive : () => props.editor.isActive('italic',),
      command  : () => props.editor.chain().focus().toggleItalic().run(),
      icon     : ItalicIcon,
    },
    {
      name     : 'underline',
      isActive : () => props.editor.isActive('underline',),
      command  : () => props.editor.chain().focus().toggleUnderline().run(),
      icon     : UnderlineIcon,
    },
    {
      name     : 'strike',
      isActive : () => props.editor.isActive('strike',),
      command  : () => props.editor.chain().focus().toggleStrike().run(),
      icon     : StrikethroughIcon,
    },
    {
      name     : 'code',
      isActive : () => props.editor.isActive('code',),
      command  : () => props.editor.chain().focus().toggleCode().run(),
      icon     : CodeIcon,
    },
  ]

  const bubbleMenuProps: EditorBubbleMenuProps = {
    ...props,
    shouldShow : ({ state, editor, },) => {
      const { selection, } = state
      const { empty, } = selection

      // don't show bubble menu if:
      // - the selected node is an image
      // - the selection is empty
      // - the selection is a node selection (for drag handles)
      if (editor.isActive('image',) || empty || isNodeSelection(selection,)) {
        return false
      }
      return true
    },
    tippyOptions : {
      moveTransition : 'transform 0.15s ease-out',
      onHidden       : () => {
        setIsNodeSelectorOpen(false,)
        setIsLinkSelectorOpen(false,)
      },
    },
  }

  const [ isNodeSelectorOpen, setIsNodeSelectorOpen, ] = useState(false,)
  const [ isLinkSelectorOpen, setIsLinkSelectorOpen, ] = useState(false,)

  return (
    <BubbleMenu
      {...bubbleMenuProps}
      className={'flex w-fit divide-x divide-rule rounded border border-rule bg-paper shadow-xl'}
    >
      <NodeSelector
        editor={props.editor}
        isOpen={isNodeSelectorOpen}
        setIsOpen={() => {
          setIsNodeSelectorOpen(!isNodeSelectorOpen,)
          setIsLinkSelectorOpen(false,)
        }}
      />
      <LinkSelector
        editor={props.editor}
        isOpen={isLinkSelectorOpen}
        setIsOpen={() => {
          setIsLinkSelectorOpen(!isLinkSelectorOpen,)
          setIsNodeSelectorOpen(false,)
        }}
      />
      <div className={'flex'}>
        {items.map((item, index,) => (
          <button
            key={index}
            onClick={item.command}
            className={'p-2 text-ink-2 hover:bg-wash active:bg-rule'}
            type={'button'}
          >
            <item.icon
              className={`h-4 w-4 ${item.isActive() ? 'text-ink' : ''}`}
            />
          </button>
        ),)}
      </div>
    </BubbleMenu>
  )
}
