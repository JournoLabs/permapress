import { EventObject, fromCallback, }                   from 'xstate'
import { FromCallbackInput, ImportPostMachineContext, } from '~/types/machines'
import type { Item, }                                   from '@seedprotocol/sdk'
import { convertImageToDataUrl, }                      from '~/helpers/image'
import { materializeImportedHtmlImages, }               from '~/helpers/materializeImportedHtmlImages'


export const createPost = fromCallback<
  EventObject, FromCallbackInput<ImportPostMachineContext>
>(( {
  sendBack,
  input: { context, },
}, ) => {

  const { processedHtml, url, createItem, extractedMetadata, } = context

  if ( !processedHtml ) {
    sendBack( { type : 'createPostFailure', }, )
    return
  }

  const _createPost = async (): Promise<Item<any> | void | null> => {
    // Fetch everything before creating the Post. No hook shows it until the import succeeds, so
    // the SDK may unload it a grace period after creation, and fetching the images can take longer.
    let featureImage: string | undefined
    if ( extractedMetadata?.featuredImageUrl ) {
      try {
        const { dataUrl, } = await convertImageToDataUrl(extractedMetadata.featuredImageUrl,)
        featureImage = dataUrl
      } catch {
        // Skip featureImage on fetch failure (CORS, 404, etc.)
      }
    }

    // 0119: leave html archival (no leading-head strip). Metadata fills Post fields below.
    const finalHtml = await materializeImportedHtmlImages(processedHtml, url,)

    const post = await createItem('Post',)

    if ( !post ) return null

    post.importUrl = url
    post.title = extractedMetadata?.title ?? ''
    post.summary = extractedMetadata?.summary ?? ''
    if ( featureImage ) post.featureImage = featureImage
    post.html = finalHtml

    return post
  }

  _createPost().then( ( post, ) => {
    if ( post ) {
      sendBack( { type : 'createPostSuccess', post, }, )
    } else {
      sendBack( { type : 'createPostFailure', }, )
    }
  }, ( err, ) => {
    console.warn('Creating the imported post failed', err,)
    sendBack( { type : 'createPostFailure', }, )
  },)
},)
