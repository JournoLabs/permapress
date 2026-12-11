import { FC } from 'react'
import { useNavigate } from 'react-router'
import { SeedImage, useItemProperty } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { resolveAccent } from '@permapress/imprint'
import { Mark } from '~/components/imprint'
import SeedListRow, { RowDate, RowMeta, SeedRowState, seedRowTime, useListRowItem } from '~/components/Page/SeedListRow'

const NAMED = {
  Publication: { noun: 'Publication', path: '/publications', accent: 'publication', mark: 'pub' },
  // A portfolio's colour, not a publication's (0212, 0216).
  Portfolio: { noun: 'Portfolio', path: '/portfolios', accent: 'portfolio', mark: 'identity' },
} as const

type Props = {
  model: keyof typeof NAMED
  /** The row from the list query. */
  item: IItem<any>
}

/** A publication's or portfolio's row: logo or mark, name, url and description, Live or Publish N changes. */
const NamedListItem: FC<Props> = ({ model, item: listItem }) => {
  const navigate = useNavigate()
  const named = NAMED[model]
  const item = useListRowItem(model, listItem)
  const { property: logoProperty } = useItemProperty({
    propertyName: 'logo',
    seedLocalId: item.seedLocalId,
    seedUid: item.seedUid,
  })

  const name = (item as { name?: string }).name
  const description = (item as { description?: string }).description
  const url = (item as { url?: string }).url
  const logoUrl =
    logoProperty?.value && typeof logoProperty.value === 'string' ? logoProperty.value : null
  const accent = resolveAccent(named.accent, {
    seedUid: item.seedUid,
    seedLocalId: item.seedLocalId,
    accent: (item as { accent?: unknown }).accent,
  })
  const editHref = `${named.path}/${item.seedUid || item.seedLocalId}`
  const untitled = `Untitled ${named.noun}`
  const time = seedRowTime(item)

  return (
    <SeedListRow
      model={model}
      item={item}
      href={editHref}
      style={{ ['--pub' as string]: accent }}
      label={name || untitled}
      title={name || untitled}
      titleClassName={!name ? 'text-ink-3' : undefined}
      mark={
        logoUrl && logoProperty ? (
          <SeedImage
            imageProperty={logoProperty}
            alt=""
            width={40}
            height={40}
            className="size-slot rounded-[10px] object-cover"
          />
        ) : named.mark === 'pub' ? (
          <Mark kind="pub" title={name || named.noun} accent={accent} />
        ) : (
          <Mark kind="identity" name={name || named.noun} accent={accent} />
        )
      }
      meta={
        <RowMeta
          parts={[
            time != null && <RowDate time={time} />,
            url && <span className="truncate font-mono text-[12.5px]">{url}</span>,
            description && <span className="line-clamp-1 max-w-[28ch]">{description}</span>,
          ]}
        />
      }
      state={
        <SeedRowState
          seedLocalId={item.seedLocalId}
          seedUid={item.seedUid}
          published="live"
          onPublishChanges={() => navigate(editHref)}
        />
      }
    />
  )
}

export default NamedListItem
