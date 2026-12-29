import { assign, setup, }            from 'xstate'
import { requestHtml, }              from '~/services/importPost/actors/requestHtml'
import { processHtml, }              from '~/services/importPost/actors/processHtml'
import { createPost, }               from '~/services/importPost/actors/createPost'
import { ImportPostMachineContext, } from '~/types/machines'

export const importPostMachine = setup({
  types : {
    context : {} as ImportPostMachineContext,
    input   : {} as ImportPostMachineContext,
  },
  actors : {
    requestHtml,
    processHtml,
    createPost,
  },
},).createMachine({
  initial : 'requestingHtml',
  context : ({ input, },) => input,
  states  : {
    requestingHtml : {
      on : {
        htmlReceived : {
          target  : 'processingHtml',
          actions : assign({
            originalHtml : ( { event, },) => event.html,
          },),
        },
        requestHtmlFailure : {
          target  : 'failure',
          actions : assign({
            failedStep     : 'fetch',
            failureMessage : ( { event, },) => event.message,
          },),
        },
        sessionRefused : {
          target  : 'failure',
          actions : assign({ failedStep : 'signIn', },),
        },
      },
      invoke : {
        src   : 'requestHtml',
        input : ({ context, },) => ({ context, }),
      },
    },
    processingHtml : {
      on : {
        processHtmlSuccess : {
          target  : 'creatingPost',
          actions : assign({
            processedHtml     : ( { event, },) => event.processedHtml,
            extractedMetadata : ( { event, },) => event.extractedMetadata,
          },),
        },
        processHtmlFailure : {
          target  : 'failure',
          actions : assign({ failedStep : 'extract', },),
        },
      },
      invoke : {
        src   : 'processHtml',
        input : ({ context, },) => ({ context, }),
      },
    },
    creatingPost : {
      on : {
        createPostSuccess : {
          target  : 'success',
          actions : assign({
            post : ( { event, },) => event.post,
          },),
        },
        createPostFailure : {
          target  : 'failure',
          actions : assign({ failedStep : 'create', },),
        },
      },
      invoke : {
        src   : 'createPost',
        input : ({ context, },) => ({ context, }),
      },
    },
    success : {
      type : 'final',
    },
    failure : {
      type : 'final',
    },
  },
},)
