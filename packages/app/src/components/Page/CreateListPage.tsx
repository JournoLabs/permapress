import type { FC, ReactNode } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { Loader2 } from 'lucide-react'
import ListCreateNew from '~/components/Page/ListCreateNew'
import OwnedListRows, { type ListSection } from '~/components/Page/OwnedListRows'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { Button } from '~/components/ui/button'
import type { TrashModel } from '~/helpers/trash'
import { useCreateAndOpen } from '~/hooks/useCreateAndOpen'
import { useOwnedList } from '~/hooks/useOwnedList'

type Props = {
  modelName: TrashModel
  /** Singular and plural, lower case. The plural is the item pages' path too. */
  noun: [string, string]
  title: string
  description: ReactNode
  /** What one is and why to create it, on the empty list. */
  lede: string
  /** Creates an item, which the page then opens. A module-level function. */
  create: () => Promise<{ seedLocalId: string } | undefined>
  /** Rows to leave out. A module-level function. */
  keep?: (item: IItem<any>) => boolean
  row: (item: IItem<any>) => ReactNode
  section?: ListSection
  /** A line between the header and the rows. */
  notice?: ReactNode
}

/**
 * A workspace list with one create: Identities, Publications and Portfolios. The button names what
 * it creates, in the header once there are rows and in the empty state before.
 */
const CreateListPage: FC<Props> = ({
  modelName,
  noun,
  title,
  description,
  lede,
  create,
  keep,
  row,
  section,
  notice,
}) => {
  const [one, many] = noun
  const action = `Create ${one}`
  const list = useOwnedList({ modelName, noun, keep })
  const { start, isCreating, error } = useCreateAndOpen(
    create,
    (id) => `/${many}/${id}`,
    `Couldn’t create ${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}. Try again.`,
  )

  return (
    <PageContainer>
      <PageHeader
        title={title}
        description={description}
        actions={
          list.hasItems ? (
            <Button type="button" disabled={isCreating} onClick={start}>
              {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
              {action}
            </Button>
          ) : undefined
        }
      />
      {notice}
      {error && !list.isEmpty && (
        <div className="mt-4 rounded-lg bg-danger-soft p-4 text-sm text-danger" role="alert">
          {error}
        </div>
      )}
      <OwnedListRows
        list={list}
        nouns={many}
        empty={
          <ListCreateNew
            nouns={many}
            lede={lede}
            action={action}
            onCreate={start}
            isCreating={isCreating}
            error={error}
          />
        }
        row={row}
        section={section}
      />
    </PageContainer>
  )
}

export default CreateListPage
