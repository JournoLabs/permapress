import type { FC } from 'react'
import { X } from 'lucide-react'
import { Link } from 'react-router'
import { getCorrectId } from '@seedprotocol/sdk'
import { useItemProperty } from '@seedprotocol/react'
import { UNNAMED } from '@permapress/imprint'
import IdentityAvatar from '~/components/Identity/IdentityAvatar'

type Props = {
  /** The identity's uid, or its local id while a draft. */
  id: string
  /** One of the wallet's identities, so it has a page here to link to. */
  owned: boolean
  /** The wallet's identities haven't loaded, so `owned` isn't known yet. */
  loading?: boolean
  onRemove: () => void
}

/** One author of a post: the avatar and name, and a control that takes them off. */
const SelectedIdentity: FC<Props> = ({ id, owned, loading = false, onRemove }) => {
  const { localId: seedLocalId, uid: seedUid } = getCorrectId(id)
  const { property } = useItemProperty({ propertyName: 'displayName', seedLocalId, seedUid })
  const stored = typeof property?.value === 'string' ? property.value.trim() : ''
  // An identity that isn't in the list may be another wallet's, or not synced: say only what is known.
  const waiting = !stored && !owned && loading
  const name = stored || (owned ? UNNAMED.Identity : 'Author not in your identities')

  const body = (
    <>
      <IdentityAvatar identityId={id} width={24} height={24} />
      <span className="truncate">{waiting ? 'Loading…' : name}</span>
    </>
  )
  const bodyClass = 'flex min-w-0 items-center gap-2 rounded-full'

  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-paper py-0.5 pl-0.5 pr-1 text-[12.5px] font-semibold text-ink">
      {owned ? (
        // A router link: desktop's hash router has no /identities file, and on web a plain href reloads.
        <Link
          to={`/identities/${id}`}
          className={`${bodyClass} hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
        >
          {body}
        </Link>
      ) : (
        <span className={bodyClass}>{body}</span>
      )}
      <button
        type="button"
        aria-label={waiting ? 'Remove author' : `Remove ${name}`}
        onClick={onRemove}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  )
}

export default SelectedIdentity
