import { EventObject, fromCallback, }                   from 'xstate'
import { ApiError, }                                    from '~/helpers/permapressApi'
import { fetchText, fetchTextNeedsSession, }            from '~/platform/fetch'
import { FromCallbackInput, ImportPostMachineContext, } from '~/types/machines'



export const requestHtml = fromCallback<EventObject, FromCallbackInput<ImportPostMachineContext>>(({ sendBack, input: { context, }, },) => {

  const { url, getSession, } = context
  
  if (!url) {
    sendBack({ type : 'requestHtmlFailure', },)
    return
  }

  const _requestHtml = async (): Promise<string | null | void> => {
    if (!fetchTextNeedsSession()) return await fetchText(url)
    // Web fetches through permapress-api, signed in (0235); no session, no fetch.
    const token = await getSession()
    if (!token) {
      sendBack({ type : 'sessionRefused', },)
      return null
    }
    return await fetchText(url, token)
  }

  _requestHtml().then(( html, ) => {
    if (html === null) return
    if (!html) {
      sendBack({ type : 'requestHtmlFailure', },)
      return
    }
    sendBack({ type : 'htmlReceived', html, },)
  },).catch(( err, ) => {
    // Too many imports for now: the page is fine, and only waiting helps.
    const message = err instanceof ApiError && err.status === 429 ? err.message : undefined
    sendBack({ type : 'requestHtmlFailure', message, },)
  },)
},)
