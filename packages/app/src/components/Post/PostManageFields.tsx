import { FC, useMemo } from 'react'
import { Form } from 'react-final-form'
import { useItem } from '@seedprotocol/react'
import EarlierVersionsField from '~/components/Form/EarlierVersionsField'
import FormField from '~/components/Form/FormField'
import SelectIdentities from '~/components/Identity/SelectIdentities'
import SelectPublication from '~/components/Publication/SelectPublication'
import { relationIds } from '~/helpers/relationIds'

function publicationIdFromPost(post: {
  publication?: string | null
  properties?: unknown
}): string | null {
  if (Array.isArray(post.properties)) {
    const row = post.properties.find(
      (p: { propertyName?: string }) => p.propertyName === 'publication',
    ) as { value?: unknown } | undefined
    if (row?.value != null && String(row.value) !== '') {
      return String(row.value)
    }
  }
  return post.publication ?? null
}

/** Normalize stored ISO / datetime to `YYYY-MM-DD` for `<input type="date">`. */
function datePublishedInputValue(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  const trimmed = raw.trim()
  const day = trimmed.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day))) return day
  const ms = Date.parse(trimmed)
  if (Number.isNaN(ms)) return ''
  return new Date(ms).toISOString().slice(0, 10)
}

type Props = {
  postId: string
  postUid: string
}

const PostManageFields: FC<Props> = ({ postId, postUid }) => {
  const { item: post } = useItem({
    modelName: 'Post',
    seedLocalId: postId,
    seedUid: postUid,
  })

  const postValues = post as {
    title?: string
    featureImage?: string
    summary?: string
    datePublished?: string
    authors?: unknown
    importUrl?: string
    publication?: string | null
    properties?: unknown
    seedLocalId?: string
    seedUid?: string
  } | null

  const initialValues = useMemo(() => {
    if (!postValues) {
      return {
        title: '',
        featureImage: '',
        summary: '',
        datePublished: '',
        authorIdentityIds: [] as string[],
        publicationId: null as string | null,
      }
    }
    return {
      title: postValues.title,
      featureImage: postValues.featureImage,
      summary: postValues.summary,
      datePublished: datePublishedInputValue(postValues.datePublished),
      authorIdentityIds: relationIds(postValues.authors),
      publicationId: publicationIdFromPost(postValues),
    }
  }, [postId, postUid, postValues?.seedLocalId, postValues?.seedUid])

  const importUrl =
    postValues && typeof postValues.importUrl === 'string' ? postValues.importUrl : null

  if (!post) {
    return <div className="text-sm text-ink-3">Loading…</div>
  }

  return (
    <Form initialValues={initialValues} onSubmit={() => {}} keepDirtyOnReinitialize>
      {({ handleSubmit }) => (
        <form className="max-w-2xl" onSubmit={handleSubmit}>
          {importUrl ? (
            <p className="mb-8 text-[12.5px] text-ink-3">
              Source{' '}
              <a
                href={importUrl}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-ink underline-offset-4 hover:underline"
              >
                {importUrl}
              </a>
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-x-6 gap-y-8">
            <FormField
              modelName="Post"
              propertyName="title"
              seedLocalId={post.seedLocalId}
              seedUid={post.seedUid}
              fieldName="title"
              label="Title"
              placeholder=""
              inputType="text"
            />
            <FormField
              modelName="Post"
              propertyName="summary"
              seedLocalId={post.seedLocalId}
              seedUid={post.seedUid}
              fieldName="summary"
              label="Summary"
              placeholder=""
              inputType="textarea"
            />
            <FormField
              modelName="Post"
              propertyName="datePublished"
              seedLocalId={post.seedLocalId}
              seedUid={post.seedUid}
              fieldName="datePublished"
              label="Published date"
              placeholder=""
              inputType="date"
              subtext="Optional. Shown on the public byline. Leave blank to use the time you publish."
            />
            <FormField
              modelName="Post"
              propertyName="featureImage"
              seedLocalId={post.seedLocalId}
              seedUid={post.seedUid}
              fieldName="featureImage"
              label="Featured Image"
              placeholder=""
              inputType="imageUpload"
            />
            <SelectIdentities postId={post.seedLocalId} postUid={post.seedUid} />
            <SelectPublication
              postSeedLocalId={post.seedLocalId}
              postSeedUid={post.seedUid}
            />
            <EarlierVersionsField model="Post" seedLocalId={post.seedLocalId} seedUid={post.seedUid} />
          </div>
        </form>
      )}
    </Form>
  )
}

export default PostManageFields
