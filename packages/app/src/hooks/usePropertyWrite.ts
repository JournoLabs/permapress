import { useCallback, useEffect, useRef, useState } from 'react'
import { getPropertySchema, ItemProperty, type IItemProperty } from '@seedprotocol/sdk'
import { useCreateItemProperty, useItem, useItemProperty } from '@seedprotocol/react'
import { usePublishPendingDiffContextOptional } from '~/contexts/PublishPendingDiffContext'
import { formatSaveFailureMessage, setAndSave, type SavableProperty } from '~/helpers/propertySave'
import seedSchema from '../../seedSchema.json'

type PropertyRecordSchema = {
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
  const publishPendingCtx = usePublishPendingDiffContextOptional()
  const pendingDiffRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const propertyRecordSchemaRef = useRef<PropertyRecordSchema | undefined>(undefined)
  const onRefusedRef = useRef(onRefused)
  onRefusedRef.current = onRefused

  const schedulePublishPendingDiffRefresh = useCallback(() => {
    if (!publishPendingCtx?.refreshPendingDiff) return
    if (pendingDiffRefreshTimerRef.current) {
      clearTimeout(pendingDiffRefreshTimerRef.current)
    }
    pendingDiffRefreshTimerRef.current = setTimeout(() => {
      pendingDiffRefreshTimerRef.current = null
      void publishPendingCtx.refreshPendingDiff()
    }, 500)
  }, [publishPendingCtx])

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
  const saveTo = useCallback(async (property: SavableProperty, value: unknown) => {
    const seq = ++saveSeqRef.current
    try {
      await setAndSave(property, value)
      if (seq === saveSeqRef.current) setSaveError(null)
    } catch (e) {
      console.warn(`Couldn’t save ${modelName}.${propertyName}`, e)
      if (seq !== saveSeqRef.current) return
      setSaveError(formatSaveFailureMessage(e))
      onRefusedRef.current?.(property, value)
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

  const write = useCallback(async (newValue: string | File) => {
    const propToUse = (hasPersistedEffectiveProperty ? effectiveProperty : null) ?? createdPropertyRef.current
    if (propToUse) {
      void saveTo(propToUse as SavableProperty, newValue)
      schedulePublishPendingDiffRefresh()
      return
    }
    if (item && (seedLocalId || seedUid)) {
      try {
        const propertyRecordSchema =
          propertyRecordSchemaRef.current ??
          await resolvePropertyRecordSchema(modelName, propertyName)
        propertyRecordSchemaRef.current = propertyRecordSchema
        const created = createItemProperty({
          propertyName,
          modelName,
          seedLocalId: seedLocalId || undefined,
          seedUid,
          propertyValue: newValue,
          propertyRecordSchema,
        })
        if (created) {
          releaseCreated()
          createdPropertyRef.current = created as { value: string }
          createdHeldRef.current = ItemProperty.retain(created as IItemProperty<any>)
          // `create` already holds the value, so assigning it would write nothing; `setValue` writes
          // it once the property's definition and seed are known.
          void saveTo(created as SavableProperty, newValue)
        }
      } catch {
        // ignore
      }
      schedulePublishPendingDiffRefresh()
    }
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

  return { property: effectiveProperty, createdPropertyRef, write, saveError }
}
