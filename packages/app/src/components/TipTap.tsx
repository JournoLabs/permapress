import { EditorContent, Editor } from '@tiptap/react'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNovelEditor, }                         from '~/components/Editor/ui/editor/index'
import { EditorBubbleMenu, }                       from '~/components/Editor/ui/editor/bubble-menu'
import { ImageResizer, }                           from '~/components/Editor/ui/editor/extensions/image-resizer'
import { getCorrectId, Item, type IItem, } from '@seedprotocol/sdk'
import { useItem, useItemProperty, } from '@seedprotocol/react'
import debug from 'debug'
import { archiveBody, normalizeFragment } from '@permapress/imprint'
import { featureImageFromSrc, } from '~/helpers/image'
import { isFilePropertyValueResolved, } from '~/helpers/filePropertyValue'
import { postArchiveForSave, } from '~/helpers/postArchive'

const logger = debug('permaPress:components:TipTap')

/**
 * Each post's newest save, whichever editor made it: an older one still waiting is dropped, so
 * leaving a post and coming back can't put its earlier text over what was typed since.
 */
const latestSaves = new WeakMap<object, symbol>()

type TipTapProps = {
  postId?: string
  editable?: boolean
}

const TipTap: FC<TipTapProps> = ({ postId, editable = false }) => {
  const [isPostLoaded, setIsPostLoaded] = useState(false)

  const { localId: seedLocalId, uid: seedUid } = getCorrectId(postId)

  const { item: post, isLoading: isPostLoading, } = useItem({
    modelName: 'Post',
    seedLocalId,
    seedUid,
  })

  const {
    property: postHtmlProperty,
    isLoading: isPostHtmlLoading,
    valueStatus: htmlValueStatus,
  } = useItemProperty({
    propertyName: 'html',
    seedLocalId,
    seedUid,
  })

  // The item's html getter reads the same property; it covers a lookup that ended without the
  // property. (Item.properties is an array: no .html.)
  const htmlContent = postHtmlProperty?.value ?? (post as { html?: string } | undefined)?.html ?? ''

  /** The first image src last tried as the feature image; one that failed isn't fetched per keystroke. */
  const featureSrcTriedRef = useRef<string | undefined>(undefined)

  const savePost = useCallback(async (editor: Editor) => {
    if (!post) return
    const save = Symbol('save')
    latestSaves.set(post, save)
    // Read before anything waits: the author may leave for another post, which destroys the editor.
    const body = editor.getHTML()
    let firstHeadingNode: ProseMirrorNode | undefined
    let firstImageNode: ProseMirrorNode | undefined

    editor.state.doc.descendants((node: ProseMirrorNode, pos,) => {
      if (!firstHeadingNode && pos === 0 && node.type.name === 'heading') {
        firstHeadingNode = node
      }
      if (!firstImageNode && (node.type.name === 'image' || node.type.name === 'figure')) {
        firstImageNode = node
      }
    },)
    const headingText = (firstHeadingNode as { textContent?: string } | undefined)?.textContent
    const imageSrc = (firstImageNode as { attrs?: { src?: string } } | undefined)?.attrs?.src

    // The editor holds the body; html is the archive around it (0174).
    const fields = post as {
      title?: string
      summary?: unknown
      authors?: unknown
      datePublished?: unknown
      featureImage?: unknown
      html?: unknown
    }
    const writeBody = async () => {
      const title = fields.title || headingText
      const currentHtml = typeof fields.html === 'string' ? fields.html : ''
      const html = await postArchiveForSave({ ...fields, title }, body, currentHtml)
      if (latestSaves.get(post) !== save) return
      fields.html = html
      fields.title = title || ''
    }

    // Held until the save is done: Seed unloads an item no page shows, and then refuses its writes.
    const held = Item.retain(post as unknown as IItem<any>)
    try {
      // The text first: fetching the image can take seconds.
      await writeBody()

      if (imageSrc && !fields.featureImage) {
        const untried = imageSrc !== featureSrcTriedRef.current
        featureSrcTriedRef.current = imageSrc
        const featureImage = untried ? await featureImageFromSrc(imageSrc,) : undefined
        if (featureImage && !fields.featureImage) {
          fields.featureImage = featureImage
          await writeBody()
        }
      }
    } finally {
      if (held) post.unload()
    }
  }, [post])

  const userEditedRef = useRef(false)

  // Typesetting comes from the editor's own props: imprint-prose (0180).
  const editor = useNovelEditor({
    editable,
    content: '',
    onUpdate: ({ editor }) => {
      // setContent doesn't emit updates, so this only runs for the author's own edits.
      userEditedRef.current = true
      savePost(editor).catch((err) => logger('ERROR', 'save failed', err,))
    },
  })

  // Ownership can change after mount (connect, disconnect), and the editor is created once.
  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable)
  }, [editor, editable])

  const loadedHtmlRef = useRef<string | undefined>(undefined)

  // An unresolved Html property reads as undefined; only content goes in the editor.
  const editorHtml = isFilePropertyValueResolved('html', htmlContent) ? String(htmlContent) : ''
  // The editor edits the body only: the archive's e-content, or html from before 0174 less
  // a leading title / summary repeat, which the archive's header carries (0178).
  const postTitle = (post as { title?: unknown } | undefined)?.title
  const postSummary = (post as { summary?: unknown } | undefined)?.summary
  const editorBody = useMemo(
    () => editorHtml
      ? archiveBody(editorHtml, {
        title: typeof postTitle === 'string' ? postTitle : undefined,
        summary: typeof postSummary === 'string' ? postSummary : undefined,
      })
      : '',
    [editorHtml, postTitle, postSummary],
  )

  // Wait for the html property to settle too: a post synced from EAS resolves its body from
  // a downloaded file, often well after the item itself has loaded. `isLoading` clears once
  // the property is found; `valueStatus` is `'fetching'` while its file loads. A `'missing'`
  // body opens the editor empty, and the property re-reads its file when the file is saved.
  const isHtmlSettled = !isPostHtmlLoading && htmlValueStatus !== 'fetching'

  useEffect(() => {
    if (isPostLoading || !post || !editor || isPostLoaded || !isHtmlSettled) return
    editor.commands.setContent(editorBody)
    loadedHtmlRef.current = editorBody
    setIsPostLoaded(true)
  }, [isPostLoading, editor, post, isPostLoaded, isHtmlSettled, editorBody])

  // A body that resolves after the editor opened replaces it, unless the author has typed since.
  useEffect(() => {
    if (!editor || !isPostLoaded || !editorBody || editorBody === loadedHtmlRef.current) return
    // The author's own edits come back through savePost, normalized, as the archive's body.
    if (editorBody === normalizeFragment(editor.getHTML())) {
      loadedHtmlRef.current = editorBody
      return
    }
    // Late html never replaces the author's edits.
    if (userEditedRef.current) return
    editor.commands.setContent(editorBody)
    loadedHtmlRef.current = editorBody
  }, [editor, isPostLoaded, editorBody])

  const showLoading = !isPostLoaded

  return (
    <div
      onClick={() => {
        editor?.chain().focus().run()
      }}
    >
      {
        showLoading && (
          <span>Loading ...</span>
        )
      }
      {editor && <EditorBubbleMenu editor={editor} />}
      {editor?.isActive('image') && <ImageResizer editor={editor} />}
      <EditorContent
        className={`${isPostLoaded ? 'visible' : 'invisible'}`}
        editor={editor}
      />
    </div>
  )
}

export default TipTap
