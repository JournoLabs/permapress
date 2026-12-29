import type { FC, ReactNode } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import ArrivingRow from '~/components/Page/ArrivingRow'
import ListStatus from '~/components/Page/ListStatus'
import { listRowId, type OwnedList } from '~/hooks/useOwnedList'

/** Rows drawn apart, after the list's own, under a heading of theirs. */
export type ListSection = {
  has: (item: IItem<any>) => boolean
  draw: (rows: ReactNode[], items: IItem<any>[]) => ReactNode
}

type Props = {
  list: OwnedList
  /** Plural, lower case, for the load failure. */
  nouns: string
  /** Shown once the list is known to be empty. */
  empty: ReactNode
  row: (item: IItem<any>) => ReactNode
  section?: ListSection
}

/** A list page's status line, then its rows, each able to arrive and leave (0166, 0168). */
const OwnedListRows: FC<Props> = ({ list, nouns, empty, row, section }) => {
  // A loop, not `rows.map`: the map's callback made tsc measure IItem's variance here, and the
  // relations it left behind pushed later Item/ItemProperty checks past its instantiation limit.
  const rows: ReactNode[] = []
  const apart: ReactNode[] = []
  const apartItems: IItem<any>[] = []
  for (const item of list.rows) {
    const id = listRowId(item)
    const isApart = section?.has(item) ?? false
    if (isApart) apartItems.push(item)
    ;(isApart ? apart : rows).push(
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
      {!list.error && apart.length > 0 ? section?.draw(apart, apartItems) : null}
    </>
  )
}

export default OwnedListRows
