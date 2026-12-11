import Dexie, { Table, }              from 'dexie'
import { AppState, } from '~/types/db'

/** App-state keys earlier builds wrote and nothing reads now. */
const RETIRED_APP_STATE_KEYS = [
  'dbReady',
  'dialogStatus',
  'isSidePanelOpen',
  'post_importService',
  'arweave_downloadQueue',
  'arweave_activeDownloads',
  'arweave_successfulDownloads',
  'arweave_failedDownloads',
  'arweave_activeUploads',
  'arweave_successfulUploads',
  'arweave_failedUploads',
  'arweave_keyPath',
]

export class PermaPressDb extends Dexie {
  appState!: Table<AppState>

  constructor () {
    super('PermaPress',)
    this.version(1,).stores({
      appState                : '++id, key, value, createdAt, updatedAt', // Primary key and indexed props
      imports                 : 'id, createdAt, updatedAt, status, postId, url, error',
    },)
    // Version 2 drops the never-used imports table and the retired keys' rows.
    this.version(2,).stores({
      imports : null,
    },).upgrade((tx,) => tx.table('appState',).where('key',).anyOf(RETIRED_APP_STATE_KEYS,).delete(),)
  }
}

export const db = new PermaPressDb()
