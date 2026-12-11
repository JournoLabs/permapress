import { FC, useMemo } from 'react'
import { Form } from 'react-final-form'
import { useItemProperty } from '@seedprotocol/react'
import FormField from '~/components/Form/FormField'

type Props = {
  model: 'Post' | 'Publication' | 'Portfolio'
  seedLocalId: string
  seedUid?: string
}

const OPTIONS = {
  Post: [
    { value: 'inherit', label: 'Use the publication’s setting' },
    { value: 'shown', label: 'Show on the public page' },
    { value: 'hidden', label: 'Hide from the public page' },
  ],
  Publication: [
    { value: 'shown', label: 'Show on the public page' },
    { value: 'hidden', label: 'Hide from the public page' },
  ],
  Portfolio: [
    { value: 'shown', label: 'Show on the public page' },
    { value: 'hidden', label: 'Hide from the public page' },
  ],
} as const

const SUBTEXT = {
  Post: 'Hiding drops the list and the version pages from this site. The attestations and Arweave files stay public, and the page says the post has changed. Takes effect when you publish.',
  Publication:
    'The default for this title’s posts. A post can choose for itself. Hiding drops the list and the version pages from this site; the attestations and Arweave files stay public. Takes effect when you publish.',
  Portfolio:
    'Hiding drops the earlier Publishes from the record panel on this site. The attestations and Arweave files stay public, and the panel says the portfolio has changed. Takes effect when you publish.',
}

/**
 * Whether this host offers a record's earlier versions (0258; a portfolio's, 0278). An attested
 * property, so it saves like any field and takes effect at the next Publish. The field keeps its own
 * form: it sits in Post Details, under a title's name fields and in a portfolio's Details alike.
 */
const EarlierVersionsField: FC<Props> = ({ model, seedLocalId, seedUid }) => {
  const { property } = useItemProperty({ propertyName: 'earlierVersions', seedLocalId, seedUid })
  const stored = typeof property?.value === 'string' ? property.value : ''
  const fallback = OPTIONS[model][0].value
  const initialValues = useMemo(
    () => ({ earlierVersions: OPTIONS[model].some((o) => o.value === stored) ? stored : fallback }),
    [model, stored, fallback],
  )

  return (
    <Form initialValues={initialValues} onSubmit={() => {}} keepDirtyOnReinitialize>
      {() => (
        <FormField
          modelName={model}
          propertyName="earlierVersions"
          seedLocalId={seedLocalId}
          seedUid={seedUid}
          fieldName="earlierVersions"
          label="Earlier versions"
          inputType="select"
          options={OPTIONS[model]}
          subtext={SUBTEXT[model]}
        />
      )}
    </Form>
  )
}

export default EarlierVersionsField
