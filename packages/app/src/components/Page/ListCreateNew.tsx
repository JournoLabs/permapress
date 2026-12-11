import type { FC } from 'react'
import { Loader2 } from 'lucide-react'
import { useActiveAccount } from 'thirdweb/react'
import EmptyList from '~/components/Page/EmptyList'
import { Button } from '~/components/ui/button'

type Props = {
  /** Plural, lower case: "publications". */
  nouns: string
  lede: string
  /** The button's words: "Create publication". */
  action: string
  onCreate: () => void
  isCreating: boolean
  error?: string | null
}

/** A list page's empty state with its one create button (0079). */
const ListCreateNew: FC<Props> = ({ nouns, lede, action, onCreate, isCreating, error }) => {
  const account = useActiveAccount()
  return (
    <EmptyList
      title={`No ${nouns} yet`}
      lede={lede}
      connectStrip={account ? undefined : `Connect an account to download ${nouns} you’ve already published.`}
      error={error}
    >
      <Button
        type="button"
        disabled={isCreating}
        onClick={onCreate}
        size="verb"
      >
        {isCreating && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />}
        {isCreating ? 'Creating…' : action}
      </Button>
    </EmptyList>
  )
}

export default ListCreateNew
