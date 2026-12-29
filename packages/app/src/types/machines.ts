import { Item, } from '@seedprotocol/sdk'
import type { PageMetadata, } from '~/helpers/extractPageMetadata'

export type CreateItemFn = (modelName: string) => Promise<Item<any> | null | undefined>

/** `signIn`: on web, the author didn't sign in, so the page wasn't requested (0235). */
export type ImportPostFailedStep = 'signIn' | 'fetch' | 'extract' | 'create'

export type ImportPostMachineContext = {
  url: string
  originalHtml?: string
  processedHtml?: string
  extractedMetadata?: PageMetadata
  post?: Item<any>
  createItem: CreateItemFn
  /** The author's signed-in session for web's fetch (0235); null when they don't sign in. */
  getSession: () => Promise<string | null>
  /** The step a failed import stopped at. */
  failedStep?: ImportPostFailedStep
  /** What the server said about the failure, when the author can act on it. */
  failureMessage?: string
}

export type FromCallbackInput<T, P = undefined> = {
  context: T
  event?: P
}
