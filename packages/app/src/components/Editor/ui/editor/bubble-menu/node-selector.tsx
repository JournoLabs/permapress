import { Editor, } from '@tiptap/core'
import { Check, ChevronDown, }          from 'lucide-react'
import * as Popover                      from '@radix-ui/react-popover'
import { Dispatch, FC, SetStateAction, } from 'react'
import { BubbleMenuItem, }               from '.'
import { blockTypes, }                   from '../extensions/block-types'

interface NodeSelectorProps {
  editor: Editor
  isOpen: boolean
  setIsOpen: Dispatch<SetStateAction<boolean>>
}

export const NodeSelector: FC<NodeSelectorProps> = ({
  editor,
  isOpen,
  setIsOpen,
},) => {
  const items: BubbleMenuItem[] = blockTypes.map(({ title, icon, apply, isActive, },) => ({
    name     : title,
    icon,
    command  : () => apply(editor.chain().focus(),).run(),
    isActive : () => isActive(editor,),
  }),)

  const activeItem = items.filter((item,) => item.isActive(),).pop() ?? {
    name : 'Multiple',
  }

  return (
    <Popover.Root open={isOpen}>
      <div className={'relative h-full'}>
        <Popover.Trigger
          className={'flex h-full items-center gap-1 whitespace-nowrap p-2 text-sm font-medium text-ink-2 hover:bg-wash active:bg-rule'}
          onClick={() => setIsOpen(!isOpen,)}
        >
          <span>{activeItem?.name}</span>
          <ChevronDown className={'h-4 w-4'} />
        </Popover.Trigger>

        <Popover.Content
          align={'start'}
          className={'z-[99999] my-1 flex max-h-80 w-48 flex-col overflow-hidden overflow-y-auto rounded border border-rule bg-paper p-1 shadow-xl animate-in fade-in slide-in-from-top-1'}
        >
          {items.map((item, index,) => (
            <button
              key={index}
              onClick={() => {
                item.command()
                setIsOpen(false,)
              }}
              className={'flex items-center justify-between rounded-sm px-2 py-1 text-sm text-ink-2 hover:bg-wash'}
              type={'button'}
            >
              <div className={'flex items-center space-x-2'}>
                <div className={'flex items-center space-x-2'}>
                  {' '}
                  <item.icon className={'h-3 w-3'} />
                </div>
                <span>{item.name}</span>
              </div>
              {activeItem.name === item.name && (
                <Check className={'h-4 w-4'} />
              )}
            </button>
          ),)}
        </Popover.Content>
      </div>
    </Popover.Root>
  )
}
