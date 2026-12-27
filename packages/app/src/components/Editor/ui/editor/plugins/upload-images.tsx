import { blobToDataUrl, }               from '~/helpers/image'
import { failureToast, outcomeToast, } from '~/helpers/toast'
import { Plugin, PluginKey, Transaction, }        from '@tiptap/pm/state'
import { Decoration, DecorationSet, EditorView, } from '@tiptap/pm/view'
import { insertPoint, Mapping, }                  from '@tiptap/pm/transform'
import type { Node as ProseMirrorNode, }          from '@tiptap/pm/model'

/** An image being read: the range it will replace, empty when nothing was selected. */
type Upload = {
  id: string
  from: number
  to: number
  placeholder: HTMLElement
  image: HTMLImageElement
}

type UploadAction = { add: Upload } | { remove: string }

const uploadKey = new PluginKey<Upload[]>('upload-image',)

/** The upload's range after an edit; null once the content around it is gone. */
const mapUpload = (upload: Upload, mapping: Mapping,): Upload | null => {
  const from = mapping.mapResult(upload.from, 1,)
  const to = mapping.mapResult(upload.to, -1,)
  if (from.deletedAcross && to.deletedAcross) return null
  // Nothing selected, or it was typed over: the image goes after what was typed.
  const end = Math.max(from.pos, to.pos,)
  const typedOver = from.deletedAfter && to.deletedBefore
  return { ...upload, from : upload.from === upload.to || typedOver ? end : from.pos, to : end, }
}

const UploadImagesPlugin = () =>
  new Plugin<Upload[]>({
    key   : uploadKey,
    state : {
      init : () => [],
      apply (tr, uploads,) {
        const mapped = tr.docChanged
          ? uploads.map((upload,) => mapUpload(upload, tr.mapping,),).filter((upload,) => upload !== null,)
          : uploads
        const action = tr.getMeta(uploadKey,) as UploadAction | undefined
        if (!action) return mapped
        return 'add' in action
          ? [ ...mapped, action.add, ]
          : mapped.filter((upload,) => upload.id !== action.remove,)
      },
    },
    props : {
      decorations (state,) {
        const uploads = uploadKey.getState(state,) ?? []
        return DecorationSet.create(
          state.doc,
          uploads.map(({ id, to, placeholder, },) => Decoration.widget(to, placeholder, { key : id, },),),
        )
      },
    },
  },)

export default UploadImagesPlugin

const makePlaceholder = () => {
  const placeholder = document.createElement('div',)
  placeholder.setAttribute('class', 'img-placeholder',)
  const image = document.createElement('img',)
  image.setAttribute('class', 'opacity-40 rounded-lg border border-rule',)
  // The file is still being read: startImageUpload sets src when it has it.
  placeholder.appendChild(image,)
  return { placeholder, image, }
}

const findUpload = (view: EditorView, id: string,) =>
  uploadKey.getState(view.state,)?.find((upload,) => upload.id === id,)

/**
 * Where an image asked for at `pos` goes: before the paragraph at its start or when it is empty,
 * after it at its end, under the figure in a caption, and at `pos` itself in the middle of text,
 * which it splits.
 */
const imagePoint = (doc: ProseMirrorNode, pos: number,): number => {
  const $pos = doc.resolve(Math.min(pos, doc.content.size,),)
  if ($pos.parent.type.name === 'figure') return $pos.after()
  return insertPoint(doc, $pos.pos, doc.type.schema.nodes.image,) ?? $pos.pos
}

/** Puts `image` in the range's place; throws if the document can't take it there. */
const insertImage = (tr: Transaction, { from, to, }: Upload, image: ProseMirrorNode,) => {
  const selected = tr.doc.nodeAt(from,)
  if (selected?.isBlock && selected.isAtom && selected.nodeSize === to - from) {
    // A selected image or rule: swapped, since deleting an only block leaves an empty paragraph.
    return tr.replaceWith(from, to, image,)
  }
  if (from < to) tr.delete(from, to,)
  const steps = tr.steps.length
  tr.insert(imagePoint(tr.doc, tr.mapping.map(from,),), image,)
  if (tr.steps.length === steps) throw new Error('No place for an image here',)
  return tr
}

/**
 * Sets the cursor where it already is. Chrome keeps the place a click gave it, and once an image is
 * put above that paragraph the next key types above the image, though the selection reads right.
 */
const setCursorAgain = (view: EditorView,) => {
  const selection = view.dom.ownerDocument.getSelection()
  const node = selection?.anchorNode
  if (!selection?.isCollapsed || !node || !view.hasFocus()) return
  const offset = selection.anchorOffset
  selection.removeAllRanges()
  selection.collapse(node, offset,)
}

/**
 * Reads the image and puts it at `pos`, or in place of `pos` to `end` when something is selected.
 * What is selected stays until the image is ready, so a failure loses nothing.
 */
export function startImageUpload (file: File, view: EditorView, pos: number, end = pos,) {
  // check if the file is an image
  if (!file.type.includes('image/',)) {
    failureToast('File type not supported.',)
    return

    // check if the file size is less than 20MB
  } else if (file.size / 1024 / 1024 > 20) {
    failureToast('File size too big (max 20MB).',)
    return
  }

  const id = crypto.randomUUID()
  const { placeholder, image, } = makePlaceholder()

  // The placeholder goes in now, while pos is current; the range maps through any edits made
  // while the file is read.
  const point = imagePoint(view.state.doc, pos,)
  const add: Upload = { id, placeholder, image, ...(pos < end ? { from : pos, to : end, } : { from : point, to : point, }), }
  view.dispatch(view.state.tr.setMeta(uploadKey, { add, },),)

  const removePlaceholder = () => {
    if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(uploadKey, { remove : id, },),)
  }

  readImage(file,).then(async (src,) => {
    if (src != null) image.src = src
    const decoded = src == null ? null : await decodeImage(src,)
    // The author left the post.
    if (view.isDestroyed) return
    // The file couldn't be read or shown.
    if (decoded == null) return removePlaceholder()

    // If the content around the placeholder has been deleted, drop the image
    const upload = findUpload(view, id,)
    if (!upload) return

    try {
      const node = view.state.schema.nodes.image.create({ src : decoded, },)
      view.dispatch(insertImage(view.state.tr, upload, node,).setMeta(uploadKey, { remove : id, },),)
    } catch (err) {
      console.warn('Image insert failed', err,)
      removePlaceholder()
      failureToast('Couldn’t add that image. Nothing changed.',)
      return
    }
    setCursorAgain(view,)
    outcomeToast('Image added.',)
  },)
}

const couldNotRead = (err: unknown,): null => {
  console.warn('Image upload failed', err,)
  failureToast('Couldn’t read that image. Nothing was added.',)
  return null
}

/** Reads the file to a data URL; null, with a failure toast, if it can't be read. */
const readImage = async (file: File,): Promise<string | null> => {
  try {
    return await blobToDataUrl(file,)
  } catch (err) {
    return couldNotRead(err,)
  }
}

/** The data URL once the browser has drawn it; null, with a failure toast, if it can't. */
const decodeImage = async (dataUrl: string,): Promise<string | null> => {
  try {
    await new Promise<void>((resolve, reject,) => {
      const image = new Image()
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Image did not load',),)
      image.src = dataUrl
    },)
    return dataUrl
  } catch (err) {
    return couldNotRead(err,)
  }
}
