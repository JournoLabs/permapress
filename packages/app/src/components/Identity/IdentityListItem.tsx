import { FC } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { dayjs } from '~/helpers'
import { Seal } from '~/components/imprint'
import SeedListRow, { SeedRowState, useListRowItem } from '~/components/Page/SeedListRow'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'
import { IdentityAvatar } from '~/components/Identity/IdentityAvatar'
import { UNNAMED } from '@permapress/imprint'

type Props = {
  /** The row from the list query. */
  item: IItem<any>
  /** The publication that keeps it, for a stand-in (0246). */
  keptBy?: string
}

/** No post count: no model holds one, and the product prints only what it can observe (principle 14). */
const IdentityListItem: FC<Props> = ({ item, keptBy }) => {
  const identity = useListRowItem('Identity', item)
  const { pendingDiffLoading, isPublishedDisplay } = usePublishPendingDiff({
    seedLocalId: identity.seedLocalId,
    seedUid: identity.seedUid,
  })

  const identityHref = `/identities/${identity.seedUid || identity.seedLocalId}`
  const storedName = (identity as { displayName?: string }).displayName
  const displayName = storedName || UNNAMED.Identity

  return (
    <SeedListRow
      model="Identity"
      item={identity}
      href={identityHref}
      openLabel="Open"
      label={displayName}
      title={
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <span className="truncate">{displayName}</span>
          {isPublishedDisplay && !pendingDiffLoading ? <Seal size={15} /> : null}
        </span>
      }
      titleClassName={!storedName ? 'text-ink-3' : undefined}
      mark={<IdentityAvatar identityId={identity.seedLocalId} width={40} height={40} />}
      meta={
        keptBy && identity.seedUid ? (
          <span>
            Kept by {keptBy}
            {identity.attestationCreatedAt
              ? ` since ${dayjs(identity.attestationCreatedAt).format('D MMM YYYY')}`
              : ''}
            . Not claimed.
          </span>
        ) : identity.attestationCreatedAt ? (
          <span>Created {dayjs(identity.attestationCreatedAt).fromNow()}</span>
        ) : (
          <span>Local only</span>
        )
      }
      state={<SeedRowState seedLocalId={identity.seedLocalId} seedUid={identity.seedUid} published="published" />}
    />
  )
}

export default IdentityListItem
