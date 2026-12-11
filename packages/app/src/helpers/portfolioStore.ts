/**
 * Binds `PortfolioStore` (helpers/portfolioLists.ts) to Seed items: list properties read and
 * written through `ItemProperty`, children loaded with `Item.find`, and pending changes counted as
 * `usePublishPendingDiff` counts them for the head.
 */
import { Item, ItemProperty, getCorrectId, getPublishPendingDiff, type IItem } from '@seedprotocol/sdk'
import { countPendingPublishValueChanges } from '~/helpers/publishPendingPropertyValuesDiffer'
import { ensurePublishValueBaseline } from '~/helpers/publishValueBaseline'
import { perfTime } from '~/helpers/perfProfile'
import {
  PORTFOLIO_LIST_STORAGE_NAMES,
  type ListItem,
  type ListProperty,
  type PortfolioListName,
  type PortfolioStore,
  type RelationListField,
} from '~/helpers/portfolioLists'

const LIST_OWNER_MODEL: Record<PortfolioListName, string> = {
  sections: 'Portfolio',
  featured: 'Portfolio',
  clips: 'PortfolioSection',
}

type ItemWithProperties = ListItem & {
  allProperties?: Record<string, ListProperty | undefined>
  properties?: unknown
}

/**
 * A loaded item's value for one property as it is now: its row's value, else the item's own field.
 * Not reactive; a component that must follow the value reads it with `useItemProperty`.
 */
export function itemValue(item: ListItem | undefined, propertyName: string): unknown {
  const loaded = item as (ItemWithProperties & Record<string, unknown>) | undefined
  return loaded?.allProperties?.[propertyName]?.value ?? loaded?.[propertyName]
}

/** The item's property row for a list, under its schema key or the SDK's storage name. */
function listProperty(item: ItemWithProperties, propertyName: PortfolioListName): ListProperty | undefined {
  const storageName = PORTFOLIO_LIST_STORAGE_NAMES[propertyName]
  const byKey = item.allProperties?.[propertyName] ?? item.allProperties?.[storageName]
  if (byKey) return byKey
  if (!Array.isArray(item.properties)) return undefined
  return (item.properties as Array<ListProperty & { propertyName?: string }>).find(
    (p) => p.propertyName === propertyName || p.propertyName === storageName,
  )
}

/**
 * The list field on a loaded item (`useItem`, `Item.find`). A bare id has no properties to read,
 * and creating the row from it would replace the list, so it throws.
 */
export function relationListField(item: ListItem, propertyName: PortfolioListName): RelationListField {
  const loaded = item as ItemWithProperties
  if (loaded.allProperties == null && !Array.isArray(loaded.properties)) {
    throw new Error(`relationListField(${propertyName}) needs a loaded item, not an id`)
  }
  return {
    property: listProperty(loaded, propertyName),
    create: (ids) =>
      ItemProperty.create(
        {
          propertyName,
          modelName: item.modelName ?? LIST_OWNER_MODEL[propertyName],
          seedLocalId: item.seedLocalId || undefined,
          seedUid: item.seedUid,
          propertyValue: ids,
        },
        { waitForReady: false },
      ) as ListProperty | undefined,
  }
}

/**
 * Sets one property on a loaded item, creating the row when the item has none: a section's
 * `order` or `layout`, or a clip's fetched fields. Html, Image and File values (a copy's html, an
 * image's data URL, a `File`) go through the same setter, which stores them as files.
 */
export async function setItemValue(item: ListItem, propertyName: string, value: unknown): Promise<void> {
  const label = `setItemValue(${item.modelName ?? '?'}.${propertyName})`
  const loaded = item as ItemWithProperties
  let property = loaded.allProperties?.[propertyName] ?? loaded.allProperties?.[`${propertyName}Id`]
  if (!property && Array.isArray(loaded.properties)) {
    property = (loaded.properties as Array<ListProperty & { propertyName?: string }>).find(
      (p) => p.propertyName === propertyName || p.propertyName === `${propertyName}Id`,
    )
  }
  property ??= ItemProperty.create(
    {
      propertyName,
      modelName: item.modelName,
      seedLocalId: item.seedLocalId || undefined,
      seedUid: item.seedUid,
      propertyValue: value,
    },
    { waitForReady: false },
  ) as ListProperty | undefined
  if (!property) throw new Error(`Couldn’t create the ${propertyName} property`)
  if (property.value === value) return
  // Assigning appends the write to the SDK's outbox; `save()` waits for that write to apply.
  property.value = value
  if (typeof property.save === 'function') {
    const save = property.save.bind(property)
    await perfTime(label, () => save())
  }
}

/** Pending value changes on one item, against its last published values (as the head counts). */
export async function countItemPendingChanges(item: ListItem): Promise<number> {
  const ids = { seedLocalId: item.seedLocalId || undefined, seedUid: item.seedUid }
  const diff = await perfTime(`getPublishPendingDiff(${item.modelName ?? '?'})`, () => getPublishPendingDiff(ids))
  const baseline = ensurePublishValueBaseline(
    item.seedLocalId || item.seedUid || '',
    diff.lastPublishedVersionUid,
    diff.pendingProperties,
  )
  return countPendingPublishValueChanges(diff.pendingProperties, baseline?.values)
}

/** `Item.find` calls through the store still running, for the profile: do they queue on load? */
let findsInFlight = 0

/**
 * Finds still running, by model and id. A new item takes seconds to load the first time, and the
 * list hooks, Add work and the checks page each asked for it on their own; they now share one
 * load. Settled finds are dropped: the SDK's own cache answers repeat finds at once.
 */
const findsRunning = new Map<string, Promise<IItem<any> | undefined>>()

export function findItem(modelName: string, id: string): Promise<IItem<any> | undefined> {
  const { localId, uid } = getCorrectId(id)
  const key = `${modelName}\0${localId ?? ''}\0${uid ?? ''}`
  const running = findsRunning.get(key)
  if (running) return running
  findsInFlight++
  const find = perfTime(
    `Item.find(${modelName})`,
    () => Item.find({ modelName, seedLocalId: localId, seedUid: uid }),
    { inFlight: findsInFlight },
  )
    .then((found) => (found as IItem<any> | undefined) ?? undefined)
    .finally(() => {
      findsInFlight--
      findsRunning.delete(key)
    })
  findsRunning.set(key, find)
  return find
}

/**
 * Starts loading an item we've just created, so whoever asks for it next (the list hook drawing
 * the new row, Add work writing to the clip) joins a load already under way.
 */
export function preloadItem(modelName: string, seedLocalId: string): void {
  findItem(modelName, seedLocalId).catch((err) => console.warn(`Preloading the new ${modelName} failed`, err))
}

export const portfolioStore: PortfolioStore = {
  field: relationListField,
  find: findItem,
  pendingChangeCount: countItemPendingChanges,
  setText: setItemValue,
}
