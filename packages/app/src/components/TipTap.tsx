import { EditorContent, Editor } from '@tiptap/react'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNovelEditor, }                         from '~/components/Editor/ui/editor/index'
import { EditorBubbleMenu, }                       from '~/components/Editor/ui/editor/bubble-menu'
import { ImageResizer, }                           from '~/components/Editor/ui/editor/extensions/image-resizer'
import { getCorrectId, } from '@seedprotocol/sdk'
import { useItem, useItemProperty, } from '@seedprotocol/react'
import debug from 'debug'
import { archiveBody, normalizeFragment } from '@permapress/imprint'
import { featureImageFromSrc, } from '~/helpers/image'
import { logFilePropertyIfUnresolved, } from '~/helpers/filePropertyDebugLog'
import { isFilePropertyValueResolved, } from '~/helpers/filePropertyValue'
import { postArchiveForSave, } from '~/helpers/postArchive'

const logger = debug('permaPress:components:TipTap')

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

  /** Bumped per save; a save whose author lookup finishes after a newer one's is dropped. */
  const saveSeqRef = useRef(0)
  /** The first image src last tried as the feature image; one that failed isn't fetched per keystroke. */
  const featureSrcTriedRef = useRef<string | undefined>(undefined)

  const savePost = useCallback(async (editor: Editor) => {
    const seq = ++saveSeqRef.current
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

    let title = post?.title

    if (!title && firstHeadingNode && (firstHeadingNode as { textContent?: string }).textContent) {
      title = firstHeadingNode.textContent
    }

    if (post && firstImageNode && !post.featureImage) {
      logger('INFO', 'firstImageNode',)

      const srcValue = (firstImageNode as { attrs?: { src?: string } }).attrs?.src
      const untried = srcValue && srcValue !== featureSrcTriedRef.current
      featureSrcTriedRef.current = srcValue
      const featureImage = untried ? await featureImageFromSrc(srcValue,) : undefined
      if (featureImage) {
        ;(post as { featureImage?: string | Blob }).featureImage = featureImage
      }
    }

    if (post) {
      // The editor holds the body; html is the archive around it (0174).
      const fields = post as {
        summary?: unknown
        authors?: unknown
        datePublished?: unknown
        featureImage?: unknown
        html?: unknown
      }
      const currentHtml = typeof fields.html === 'string' ? fields.html : ''
      const html = await postArchiveForSave({ ...fields, title }, editor.getHTML(), currentHtml)
      if (seq !== saveSeqRef.current) return
      ;(post as { html?: string }).html = html
      ;(post as { title?: string }).title = title || ''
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
    // A new post has no html row yet; only a row that didn't resolve is worth a warning.
    if (!postHtmlProperty) return
    logFilePropertyIfUnresolved({
      where: 'TipTap',
      kind: 'html',
      property: postHtmlProperty,
      reason: 'editor opened without a resolved html body',
      extra: { htmlContent: typeof htmlContent === 'string' ? htmlContent.slice(0, 120) : typeof htmlContent },
    })
  }, [isPostLoading, editor, post, isPostLoaded, isHtmlSettled, editorBody, htmlContent, postHtmlProperty])

  // A body that resolves after the editor opened replaces it, unless the author has typed since.
  useEffect(() => {
    if (!editor || !isPostLoaded || !editorBody || editorBody === loadedHtmlRef.current) return
    // The author's own edits come back through savePost, normalized, as the archive's body.
    if (editorBody === normalizeFragment(editor.getHTML())) {
      loadedHtmlRef.current = editorBody
      return
    }
    if (userEditedRef.current) {
      logFilePropertyIfUnresolved({
        where: 'TipTap',
        kind: 'html',
        property: postHtmlProperty,
        reason: 'html resolved after the author started editing; kept the author\'s edits',
        force: true,
        extra: { lateLength: editorBody.length },
      })
      return
    }
    editor.commands.setContent(editorBody)
    loadedHtmlRef.current = editorBody
  }, [editor, isPostLoaded, editorBody, postHtmlProperty])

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
