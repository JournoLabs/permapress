import { FC, useMemo } from 'react'
import { Form } from 'react-final-form'
import { useItemProperty } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { hostAddress, isSeedUid, slugify, typedSlug, uidTrunc } from '@permapress/imprint'
import FormField from '~/components/Form/FormField'
import { publicHostOrigin } from '~/helpers/publicHost'

/** The proxy's value, else the property row's: a published item's proxy can be empty for a moment. */
function fieldInitialValue(topLevel: unknown, property: { value?: unknown } | null | undefined): string {
  if (typeof topLevel === 'string' && topLevel.length > 0) return topLevel
  if (property?.value != null && String(property.value) !== '') return String(property.value)
  return ''
}

/** Where each model's public page lives on the host, before its `{slug}-{trunc}` (0083). */
const PATH_PREFIX = { Publication: '/', Portfolio: '/portfolios/' } as const

type Props = {
  model: 'Publication' | 'Portfolio'
  item: IItem<any>
  /** Each field's id, which is also its form field name: Details focuses one by id (0208). */
  fieldIds: { name: string; description: string; slug: string }
  formClassName?: string
  gridClassName: string
}

/**
 * A title's or portfolio's text: name, description and address, applied as they are typed. The
 * address writes `slug`, the path its public page lives at (0075, 0083); the record's `url` is not
 * offered, since nothing prints it. The banner, colour and mark are edited on the head (0214).
 */
const NameFields: FC<Props> = ({ model, item, fieldIds, formClassName, gridClassName }) => {
  const ids = { seedLocalId: item.seedLocalId, seedUid: item.seedUid }
  const { property: nameProperty } = useItemProperty({ propertyName: 'name', ...ids })
  const { property: descriptionProperty } = useItemProperty({ propertyName: 'description', ...ids })
  const { property: slugProperty } = useItemProperty({ propertyName: 'slug', ...ids })
  const noun = model.toLowerCase()
  const name = String(nameProperty?.value ?? (item as unknown as Record<string, unknown>).name ?? '')
  // The host, then the model's path; the uid's trunc follows the slug once there is a uid.
  const addressPrefix = `${publicHostOrigin ? hostAddress(publicHostOrigin) : ''}${PATH_PREFIX[model]}`
  const addressSuffix = isSeedUid(item.seedUid) ? `-${uidTrunc(item.seedUid)}` : undefined

  const initialValues = useMemo(() => {
    const values = item as unknown as Record<string, unknown>
    return {
      [fieldIds.name]: fieldInitialValue(values.name, nameProperty),
      [fieldIds.description]: fieldInitialValue(values.description, descriptionProperty),
      [fieldIds.slug]: fieldInitialValue(values.slug, slugProperty),
    }
  }, [item, fieldIds, nameProperty, descriptionProperty, slugProperty])

  return (
    <Form initialValues={initialValues} onSubmit={() => {}} keepDirtyOnReinitialize>
      {({ handleSubmit }) => (
        <form className={formClassName} onSubmit={handleSubmit}>
          <div className={gridClassName}>
            <FormField
              modelName={model}
              propertyName="name"
              {...ids}
              fieldName={fieldIds.name}
              label="Name"
              placeholder={`${model} name`}
              inputType="text"
            />
            <FormField
              modelName={model}
              propertyName="description"
              {...ids}
              fieldName={fieldIds.description}
              label="Description"
              placeholder={`Brief description of your ${noun}`}
              inputType="textarea"
            />
            <FormField
              modelName={model}
              propertyName="slug"
              {...ids}
              fieldName={fieldIds.slug}
              label="Address"
              placeholder={slugify(name || noun)}
              subtext="Letters, numbers and hyphens. Left empty, the address comes from the name. A change takes effect when you publish, and the old address still leads here."
              inputType="text"
              affix={{ prefix: addressPrefix, suffix: addressSuffix }}
              normalize={typedSlug}
            />
          </div>
        </form>
      )}
    </Form>
  )
}

export default NameFields
