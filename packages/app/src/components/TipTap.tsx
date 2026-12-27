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

/** The srcs of the images in a body, in order. */
const imageSrcs = (doc: ProseMirrorNode): string[] => {
  const srcs: string[] = []
  doc.descendants((node: ProseMirrorNode) => {
    const src = node.type.name === 'image' || node.type.name === 'figure' ? node.attrs.src : undefined
    if (src) srcs.push(src)
  })
  return srcs
}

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

  /**
   * Every image src this editor has held. Only one it hasn't can become the feature image, so an
   * image that was there when the author removed the feature image doesn't bring it back, and one
   * that failed isn't fetched per keystroke.
   */
  const seenImagesRef = useRef(new Set<string>())

  /**
   * The title this editor last took from the heading. While the post still has it, the title
   * follows the heading; any other title is the author's, an import's or a sync's, and is kept.
   * Not known after a reload, so the title is kept then too.
   */
  const headingTitleRef = useRef<string | undefined>(undefined)

  const savePost = useCallback(async (editor: Editor) => {
    if (!post) return
    const save = Symbol('save')
    latestSaves.set(post, save)
    // Read before anything waits: the author may leave for another post, which destroys the editor.
    const body = editor.getHTML()
    let firstHeadingNode: ProseMirrorNode | undefined

    editor.state.doc.descendants((node: ProseMirrorNode, pos,) => {
      if (!firstHeadingNode && pos === 0 && node.type.name === 'heading') {
        firstHeadingNode = node
      }
    },)
    // Undefined when the body doesn't open with a heading: the title it gave stays. An emptied
    // heading empties it, so backspacing through a title doesn't leave its first letter.
    const headingText = (firstHeadingNode as { textContent?: string } | undefined)?.textContent?.trim()
    const srcs = imageSrcs(editor.state.doc)
    const newFirstImage = srcs[0] && !seenImagesRef.current.has(srcs[0]) ? srcs[0] : undefined
    for (const src of srcs) seenImagesRef.current.add(src)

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
      const titleBefore = fields.title
      if (titleBefore && titleBefore !== headingTitleRef.current) headingTitleRef.current = undefined
      const followsHeading = !titleBefore || titleBefore === headingTitleRef.current
      const title = followsHeading ? headingText ?? titleBefore : titleBefore
      const currentHtml = typeof fields.html === 'string' ? fields.html : ''
      const html = await postArchiveForSave({ ...fields, title }, body, currentHtml)
      if (latestSaves.get(post) !== save) return
      fields.html = html
      // Details may have set a title while the archive was built.
      if (title === undefined || title === titleBefore || fields.title !== titleBefore) return
      headingTitleRef.current = title
      fields.title = title
    }

    // Held until the save is done: Seed unloads an item no page shows, and then refuses its writes.
    const held = Item.retain(post as unknown as IItem<any>)
    try {
      // The text first: fetching the image can take seconds.
      await writeBody()

      if (newFirstImage && !fields.featureImage) {
        const featureImage = await featureImageFromSrc(newFirstImage,)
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

  const loadBody = (into: Editor, body: string) => {
    into.commands.setContent(body)
    loadedHtmlRef.current = body
    for (const src of imageSrcs(into.state.doc)) seenImagesRef.current.add(src)
  }

  useEffect(() => {
    if (isPostLoading || !post || !editor || isPostLoaded || !isHtmlSettled) return
    loadBody(editor, editorBody)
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
    loadBody(editor, editorBody)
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
