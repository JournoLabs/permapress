import type { TransactionTag } from '@seedprotocol/sdk'

/** Arweave tags on every upload, set once in `initPublish` (main.tsx). */
export const PERMAPRESS_ARWEAVE_UPLOAD_TAGS: TransactionTag[] = [
  { name: 'App-Name', value: 'Permapress' },
]
