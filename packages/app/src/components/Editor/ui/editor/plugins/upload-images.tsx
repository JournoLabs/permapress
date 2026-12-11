import { failureToast, outcomeToast, } from '~/helpers/toast'
import { EditorState, Plugin, PluginKey, }        from '@tiptap/pm/state'
import { Decoration, DecorationSet, EditorView, } from '@tiptap/pm/view'

const uploadKey = new PluginKey('upload-image',)

const UploadImagesPlugin = () =>
  new Plugin({
    key   : uploadKey,
    state : {
      init () {
        return DecorationSet.empty
      },
      apply (tr, set,) {
        set = set.map(tr.mapping, tr.doc,)
        // See if the transaction adds or removes any placeholders
        const action = tr.getMeta(this,)
        if (action && action.add) {
          const { id, pos, } = action.add

          const placeholder = document.createElement('div',)
          placeholder.setAttribute('class', 'img-placeholder',)
          const image = document.createElement('img',)
          image.setAttribute(
            'class',
            'opacity-40 rounded-lg border border-rule',
          )
          // The file is still being read: startImageUpload sets src when it has it.
          placeholder.appendChild(image,)
          const deco = Decoration.widget(pos + 1, placeholder, {
            id,
            image,
          },)
          set = set.add(tr.doc, [ deco, ],)
        } else if (action && action.remove) {
          set = set.remove(
            set.find(null, null, (spec,) => spec.id == action.remove.id,),
          )
        }
        return set
      },
    },
    props : {
      decorations (state,) {
        return this.getState(state,)
      },
    },
  },)

export default UploadImagesPlugin

function findPlaceholder (state: EditorState, id: {},) {
  const decos = uploadKey.getState(state,)
  const found = decos.find(null, null, (spec,) => spec.id == id,)
  return found.length ? found[0] : null
}

export function startImageUpload (file: File, view: EditorView, pos: number,) {
  // check if the file is an image
  if (!file.type.includes('image/',)) {
    failureToast('File type not supported.',)
    return

    // check if the file size is less than 20MB
  } else if (file.size / 1024 / 1024 > 20) {
    failureToast('File size too big (max 20MB).',)
    return
  }

  // A fresh object to act as the ID for this upload
  const id = {}

  // Replace the selection with a placeholder now, while pos is current; it maps through any
  // edits made while the file is read.
  const tr = view.state.tr
  if (!tr.selection.empty) {tr.deleteSelection()}
  tr.setMeta(uploadKey, { add : { id, pos : tr.mapping.map(pos,), }, },)
  view.dispatch(tr,)

  const removePlaceholder = () =>
    view.dispatch(view.state.tr.setMeta(uploadKey, { remove : { id, }, },),)

  readImage(file,).then((src,) => {
    // The file couldn't be read: take the placeholder out again.
    if (src == null) {return removePlaceholder()}
    const placeholder = findPlaceholder(view.state, id,)
    if (placeholder) {(placeholder.spec.image as HTMLImageElement).src = src}

    return decodeImage(src,).then((decoded,) => {
      // The file couldn't be shown: take the placeholder out again.
      if (decoded == null) {return removePlaceholder()}

      const found = findPlaceholder(view.state, id,)
      // If the content around the placeholder has been deleted, drop
      // the image
      if (found == null) {return}

      // Otherwise, insert it at the placeholder's position, and remove
      // the placeholder
      const node = view.state.schema.nodes.image.create({ src : decoded, },)
      const transaction = view.state.tr
        .replaceWith(found.from, found.from, node,)
        .setMeta(uploadKey, { remove : { id, }, },)
      view.dispatch(transaction,)
    },)
  },)
}

const fileToDataUrl = (file: File,): Promise<string | null | undefined> => {
  return new Promise((resolve, reject,) => {
    const reader = new FileReader()
    reader.onload = (event,) => {
      resolve(event.target?.result as string,)
    }
    reader.onerror = (error,) => {
      reject(error,)
    }
    reader.readAsDataURL(file,)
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
    const dataUrl = await fileToDataUrl(file,)
    if (!dataUrl) {throw new Error('Empty read',)}
    return dataUrl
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
    outcomeToast('Image uploaded successfully.',)
    return dataUrl
  } catch (err) {
    return couldNotRead(err,)
  }
}
