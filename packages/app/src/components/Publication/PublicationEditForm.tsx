import { FC } from 'react'
import { useItem } from '@seedprotocol/react'
import { getCorrectId } from '@seedprotocol/sdk'
import EarlierVersionsField from '~/components/Form/EarlierVersionsField'
import { PublicationCanonicalHomeField } from '~/components/Form/CanonicalHomeField'
import NameFields from '~/components/Form/NameFields'
import RecordIdField from '~/components/Publication/RecordIdField'

interface Props {
  /** Route segment (local id or uid). */
  publicationId: string
}

const FIELD_IDS = { name: 'name', description: 'description', slug: 'slug' }

const PublicationEditForm: FC<Props> = ({ publicationId }) => {
  const { localId: seedLocalId, uid: seedUid } = getCorrectId(publicationId)
  const { item: publication, isLoading, error } = useItem<any>({
    modelName: 'Publication',
    seedLocalId,
    seedUid,
  })

  if (isLoading) {
    return <div className="mt-10 text-sm text-ink-3">Loading publication…</div>
  }

  if (!publication) {
    return (
      <div className="mt-10 text-sm text-ink-3" role="status">
        {error
          ? `Couldn’t load this publication. ${error.message}`
          : 'This publication wasn’t found in your workspace.'}
      </div>
    )
  }

  return (
    <>
      <NameFields
        model="Publication"
        item={publication}
        fieldIds={FIELD_IDS}
        formClassName="mt-2 border-t border-rule pt-8"
        gridClassName="grid grid-cols-1 gap-x-6 gap-y-8"
      />
      <div className="mt-8 pb-16">
        <EarlierVersionsField
          model="Publication"
          seedLocalId={publication.seedLocalId}
          seedUid={publication.seedUid}
        />
      </div>
      <div className="pb-16">
        <PublicationCanonicalHomeField
          seedLocalId={publication.seedLocalId}
          seedUid={publication.seedUid}
        />
        <RecordIdField seedUid={publication.seedUid} />
      </div>
    </>
  )
}

export default PublicationEditForm
