import FormField from '../Form/FormField'
import { Form } from 'react-final-form'
import { FC, useMemo } from 'react'
import { useItemProperty } from '@seedprotocol/react'

type Props = {
  /** The page's loaded identity. */
  identity: { seedLocalId: string; seedUid?: string }
}

const text = (property: { value?: unknown } | undefined): string =>
  typeof property?.value === 'string' ? property.value : ''

const IdentityForm: FC<Props> = ({ identity }) => {
  const ids = { seedLocalId: identity.seedLocalId, seedUid: identity.seedUid }
  const { property: displayName } = useItemProperty({ propertyName: 'displayName', ...ids })
  const { property: profile } = useItemProperty({ propertyName: 'profile', ...ids })

  const initialValues = useMemo(
    () => ({ displayName: text(displayName), profile: text(profile) }),
    [displayName, profile],
  )

  return (
    <Form onSubmit={() => {}} initialValues={initialValues} keepDirtyOnReinitialize>
      {({ handleSubmit }) => (
        // Text only: the banner, the colour and the portrait are edited on the head (0214).
        <form className="mt-2 border-t border-rule pt-8 pb-16" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-x-6 gap-y-8">
            <FormField
              modelName="Identity"
              propertyName="displayName"
              {...ids}
              fieldName="displayName"
              label="Display Name"
              placeholder="Display Name"
            />
            <FormField
              modelName="Identity"
              propertyName="profile"
              {...ids}
              fieldName="profile"
              label="Profile"
              placeholder=""
              inputType="textarea"
              subtext="What do you want people to know about this identity? 500 character limit."
            />
          </div>
        </form>
      )}
    </Form>
  )
}

export default IdentityForm
