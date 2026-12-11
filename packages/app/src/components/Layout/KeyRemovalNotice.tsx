import type { FC } from 'react'
import { Button } from '~/components/ui/button'
import { useKeysToRemove } from '~/hooks/useKeysToRemove'
import { keyRemovalCopy, outcomeLine } from '~/helpers/keyRemoval'

/**
 * A key PermaPress no longer uses is still on the owner's account (0301). One band on every
 * authoring page until the server sees the key gone. Ink only: it isn't a record (principle 08),
 * and the page under it keeps its one `--press` verb (principle 12).
 */
const KeyRemovalNotice: FC = () => {
  const { keys, connectedManaged, busy, outcome, remove } = useKeysToRemove()
  if (keys.length === 0 && !outcome) return null
  const copy = keys.length > 0 ? keyRemovalCopy(keys, connectedManaged) : null

  return (
    <section aria-label="Old Auto-publish key" className="mb-6 border-b border-rule pb-3.5">
      {copy ? (
        <>
          <h2 className="text-[13.5px] font-bold tracking-tight text-ink">{copy.heading}</h2>
          <p className="mt-1.5 max-w-[40rem] text-sm text-ink-2">{copy.body}</p>
          {copy.account ? <p className="mt-1.5 max-w-[40rem] text-sm text-ink">{copy.account}</p> : null}
          {copy.canRemove ? (
            <Button
              variant="outline"
              size="chip"
              className="mt-3"
              disabled={busy}
              onClick={() => void remove()}
            >
              {busy ? 'Removing key…' : 'Remove key'}
            </Button>
          ) : null}
        </>
      ) : null}
      {outcome ? (
        <p className="mt-2 max-w-[40rem] text-[12.5px] text-ink" role="status">
          {outcomeLine(outcome)}
        </p>
      ) : null}
    </section>
  )
}

export default KeyRemovalNotice
