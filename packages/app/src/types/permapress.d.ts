/* Type augmentations for PermaPress - extends IItem/Item with model-specific properties.
 * `export {}` makes this file a module so `declare module` merges with the real package
 * (see TypeScript handbook: augmenting external modules). */
export {}

declare module '@seedprotocol/sdk' {
  interface IItem<T = unknown> {
    title?: string
    summary?: string
    importUrl?: string
    featureImage?: string | Blob
    html?: string
    json?: string
    authors?: unknown[]
    displayName?: string
    attestationCreatedAt?: number
    versionsCount?: number
    seedUid?: string
    /** Last attested version row (from `getItemsData` / ItemData when SDK provides it). */
    publishedVersionUid?: string | null
    publishedVersionLocalId?: string | null
    publication?: string | null
    /** Present on published items / ItemStorage-backed properties (see SDK metadata). */
    storageTransactionId?: string
    /** Identity model */
    avatarImage?: IItemProperty
    profile?: IItemProperty
    coverImage?: IItemProperty
  }

  /** Model-specific dynamic fields on `Item` (mirrors IItem); class types do not inherit IItem augmentation. */
  interface Item<T = unknown> {
    title?: string
    summary?: string
    importUrl?: string
    featureImage?: string | Blob
    html?: string
    json?: string
    authors?: unknown[]
    displayName?: string
    publication?: string | null
    storageTransactionId?: string
    avatarImage?: IItemProperty
    profile?: IItemProperty
    coverImage?: IItemProperty
    publishedVersionUid?: string | null
    publishedVersionLocalId?: string | null
  }
}
