import { useCallback, useEffect, useRef, useState } from 'react'
import { getPropertySchema, ItemProperty, type IItemProperty } from '@seedprotocol/sdk'
import { useCreateItemProperty, useItem, useItemProperty } from '@seedprotocol/react'
import { formatSaveFailureMessage, setAndSave, type SavableProperty } from '~/helpers/propertySave'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'
import seedSchema from '../../seedSchema.json'

export type PropertyRecordSchema = {
  dataType?: unknown
  ref?: unknown
  refValueType?: unknown
  storageType?: unknown
  localStorageDir?: unknown
  filenameSuffix?: unknown
  required?: unknown
}

async function resolvePropertyRecordSchema(
  modelName: string,
  propertyName: string,
): Promise<PropertyRecordSchema | undefined> {
  const sdkSchema = await getPropertySchema(modelName, propertyName)
  if (sdkSchema) return sdkSchema

  const models = (seedSchema as { models?: Array<{ name?: string; properties?: PropertyRecordSchema[] }> }).models ?? []
  const model = models.find((m) => m.name === modelName)
  return model?.properties?.find((p) => (p as { name?: string }).name === propertyName)
}

type CreateItemProperty = ReturnType<typeof useCreateItemProperty>['create']

/**
 * Creates the property row on an item that doesn't have it (a field added in a later schema) and
 * returns it, not yet saved. `create` already holds the value, so assigning it would write
 * nothing; `setAndSave` writes it through `setValue`. Pass `schemaCache` to look the record schema
 * up once per hook.
 */
export async function createPropertyRow(
  create: CreateItemProperty,
  {
    modelName,
    propertyName,
    seedLocalId,
    seedUid,
    value,
  }: { modelName: string; propertyName: string; seedLocalId?: string; seedUid?: string; value: unknown },
  schemaCache?: { current: PropertyRecordSchema | undefined },
): Promise<SavableProperty | null> {
  const propertyRecordSchema =
    schemaCache?.current ?? await resolvePropertyRecordSchema(modelName, propertyName)
  if (schemaCache) schemaCache.current = propertyRecordSchema
  const created = create({
    propertyName,
    modelName,
    seedLocalId: seedLocalId || undefined,
    seedUid,
    propertyValue: value,
    propertyRecordSchema,
  })
  return (created as SavableProperty | null | undefined) ?? null
}

export type PropertyWriteOptions = {
  modelName: string
  propertyName: string
  seedLocalId: string
  seedUid?: string
  /** After a refused save, once the SDK has rolled the property back. */
  onRefused?: (property: SavableProperty, value: unknown) => void
}

export type PropertyWrite = {
  /** The stored property, or the item's copy of it while the property loads. */
  property: ItemProperty<unknown> | { value: string; save?: () => Promise<void> } | null
  /** The property `write` created on an item that didn't have it, until the stored one appears. */
  createdPropertyRef: React.MutableRefObject<{ value: string } | null>
  /** Saves a value, creating the property first when the item has none (a field added in a later schema). */
  write: (value: string | File) => Promise<void>
  /**
   * Saves like `write`, but resolves once the save has landed: null, or the refusal as a sentence.
   * For a step that must not go on until the value is stored.
   */
  saved: (value: string | File) => Promise<string | null>
  /** The last save's refusal, as a sentence (0159), or null. */
  saveError: string | null
}

/**
 * Writes one property of one item: the form fields' save path, shared with the controls drawn on
 * the manage head (0214).
 */
export function usePropertyWrite({
  modelName,
  propertyName,
  seedLocalId,
  seedUid,
  onRefused,
}: PropertyWriteOptions): PropertyWrite {
  const pendingDiffRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const propertyRecordSchemaRef = useRef<PropertyRecordSchema | undefined>(undefined)
  const onRefusedRef = useRef(onRefused)
  onRefusedRef.current = onRefused

  /** Typing writes on every change, so the pending diff is asked once the writes pause. */
  const schedulePublishPendingDiffRefresh = useCallback(() => {
    if (pendingDiffRefreshTimerRef.current) {
      clearTimeout(pendingDiffRefreshTimerRef.current)
    }
    pendingDiffRefreshTimerRef.current = setTimeout(() => {
      pendingDiffRefreshTimerRef.current = null
      requestPublishPendingDiffRefresh(seedLocalId ? { seedLocalId } : undefined)
    }, 500)
  }, [seedLocalId])

  useEffect(() => {
    return () => {
      if (pendingDiffRefreshTimerRef.current) {
        clearTimeout(pendingDiffRefreshTimerRef.current)
      }
    }
  }, [])

  const { property: itemProperty } = useItemProperty({
    propertyName,
    seedLocalId,
    seedUid,
  })

  const { create: createItemProperty } = useCreateItemProperty()

  const { item } = useItem({
    modelName,
    seedLocalId,
    seedUid,
  })

  const propertyFromItem = Array.isArray(item?.properties)
    ? item.properties.find((p: { propertyName: string }) => p.propertyName === propertyName)
    : (item?.properties as Record<string, unknown>)?.[propertyName] ?? null
  const effectiveProperty = (itemProperty ?? propertyFromItem) as PropertyWrite['property']
  const hasPersistedEffectiveProperty =
    (effectiveProperty as { propertyRecordSchema?: unknown } | null)?.propertyRecordSchema != null

  const [saveError, setSaveError] = useState<string | null>(null)
  const saveSeqRef = useRef(0)

  /**
   * Saves and reports the outcome (0159). The SDK rolls a refused value back; `onRefused` lets the
   * caller's input follow it.
   */
  const saveTo = useCallback(async (property: SavableProperty, value: unknown): Promise<string | null> => {
    const seq = ++saveSeqRef.current
    try {
      await setAndSave(property, value)
      if (seq === saveSeqRef.current) setSaveError(null)
      return null
    } catch (e) {
      console.warn(`Couldn’t save ${modelName}.${propertyName}`, e)
      const sentence = formatSaveFailureMessage(e)
      if (seq !== saveSeqRef.current) return sentence
      setSaveError(sentence)
      onRefusedRef.current?.(property, value)
      return sentence
    }
  }, [modelName, propertyName])

  const createdPropertyRef = useRef<{ value: string } | null>(null)
  /**
   * The create path's property is held while the ref keeps it: `useCreateItemProperty` takes no
   * hold, and since Seed 0.7.10 an unheld property unloads a minute later, after which a save
   * throws `EntityUnloadedError`.
   */
  const createdHeldRef = useRef(false)
  const releaseCreated = useCallback(() => {
    const created = createdPropertyRef.current
    createdPropertyRef.current = null
    if (createdHeldRef.current) (created as IItemProperty<any> | null)?.unload()
    createdHeldRef.current = false
  }, [])
  useEffect(() => {
    if (hasPersistedEffectiveProperty) releaseCreated()
  }, [hasPersistedEffectiveProperty, releaseCreated])
  useEffect(() => releaseCreated, [seedLocalId, seedUid, releaseCreated])

  /** Starts the save; `wait` resolves once it lands. The form fields don't wait (one write per pause). */
  const run = useCallback(async (newValue: string | File, wait: boolean): Promise<string | null> => {
    const propToUse = (hasPersistedEffectiveProperty ? effectiveProperty : null) ?? createdPropertyRef.current
    if (propToUse) {
      const landed = saveTo(propToUse as SavableProperty, newValue)
      schedulePublishPendingDiffRefresh()
      return wait ? landed : null
    }
    if (item && (seedLocalId || seedUid)) {
      try {
        const created = await createPropertyRow(
          createItemProperty,
          { modelName, propertyName, seedLocalId, seedUid, value: newValue },
          propertyRecordSchemaRef,
        )
        if (created) {
          releaseCreated()
          createdPropertyRef.current = created as { value: string }
          createdHeldRef.current = ItemProperty.retain(created as unknown as IItemProperty<any>)
          const landed = saveTo(created, newValue)
          schedulePublishPendingDiffRefresh()
          return wait ? landed : null
        }
      } catch (e) {
        // Nothing was created, so there is nothing for `onRefused` to roll back.
        console.warn(`Couldn’t create ${modelName}.${propertyName}`, e)
        ++saveSeqRef.current
        const sentence = formatSaveFailureMessage(e)
        setSaveError(sentence)
        return sentence
      }
    }
    return wait ? `Couldn’t load this ${modelName} to save it.` : null
  }, [
    createItemProperty,
    effectiveProperty,
    hasPersistedEffectiveProperty,
    item,
    modelName,
    propertyName,
    releaseCreated,
    saveTo,
    schedulePublishPendingDiffRefresh,
    seedLocalId,
    seedUid,
  ])

  const write = useCallback(async (newValue: string | File) => {
    await run(newValue, false)
  }, [run])
  const saved = useCallback((newValue: string | File) => run(newValue, true), [run])

  return { property: effectiveProperty, createdPropertyRef, write, saved, saveError }
}
