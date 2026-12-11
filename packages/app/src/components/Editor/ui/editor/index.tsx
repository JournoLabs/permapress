import { useEditor, Editor as EditorClass, UseEditorOptions, } from '@tiptap/react'
import { defaultEditorProps, readOnlyEditorProps, }            from './props'
import { contentExtensions, defaultExtensions, }               from './extensions'


type UseNovelEditor = (options: Partial<UseEditorOptions>) => EditorClass | null

export const useNovelEditor: UseNovelEditor = ({
  editorProps = {
  },
  onUpdate = (): void => {},
  content = '',
  editable = false,
},) => {

  // The read-only view parses with the same content schema; only editing adds the plugins,
  // the paste and drop handlers, onUpdate and autofocus.
  return useEditor({
    extensions  : editable ? defaultExtensions : contentExtensions,
    editorProps : {
      ...(editable ? defaultEditorProps : readOnlyEditorProps),
      ...editorProps,
    },
    ...(editable ? { onUpdate, autofocus : 'end' as const, } : {}),
    editable,
    content,
    immediatelyRender : false,
  },)
}
