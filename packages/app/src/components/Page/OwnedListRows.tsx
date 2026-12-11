import type { FC, ReactNode } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import ArrivingRow from '~/components/Page/ArrivingRow'
import ListStatus from '~/components/Page/ListStatus'
import { listRowId, type OwnedList } from '~/hooks/useOwnedList'

type Props = {
  list: OwnedList
  /** Plural, lower case, for the load failure. */
  nouns: string
  /** Shown once the list is known to be empty. */
  empty: ReactNode
  row: (item: IItem<any>) => ReactNode
}

/** A list page's status line, then its rows, each able to arrive and leave (0166, 0168). */
const OwnedListRows: FC<Props> = ({ list, nouns, empty, row }) => {
  // A loop, not `rows.map`: the map's callback made tsc measure IItem's variance here, and the
  // relations it left behind pushed later Item/ItemProperty checks past its instantiation limit.
  const rows: ReactNode[] = []
  for (const item of list.rows) {
    const id = listRowId(item)
    rows.push(
      <ArrivingRow
        key={id}
        delayMs={list.arrivals.get(id)}
        leaving={list.leaving.has(id)}
        onLeft={() => list.onLeft(id)}
      >
        {row(item)}
      </ArrivingRow>,
    )
  }
  return (
    <>
      <ListStatus message={list.status} />
      <div className="border-t border-rule">
        {list.error ? (
          <div className="rounded-lg bg-danger-soft p-4 text-sm text-danger">
            {list.error instanceof Error ? list.error.message : `Failed to load ${nouns}`}
          </div>
        ) : (
          rows
        )}
        {list.isEmpty && empty}
      </div>
    </>
  )
}

export default OwnedListRows
