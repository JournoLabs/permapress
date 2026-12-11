import { FC } from 'react'
import { ExternalLink } from 'lucide-react'
import { DropdownMenuItem } from '~/components/ui/dropdown-menu'
import { easAttestationViewUrl } from '~/helpers/easAttestationUrl'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'

type Props = {
  seedLocalId: string
  seedUid?: string | null
}

const OpenEasAttestationMenuItem: FC<Props> = ({ seedLocalId, seedUid }) => {
  const { explorerUid } = usePublishPendingDiff({
    seedLocalId,
    seedUid,
  })
  const url = easAttestationViewUrl(explorerUid)
  if (!url) return null

  return (
    <DropdownMenuItem
      className="flex items-center px-4 py-2 cursor-pointer"
      onSelect={(e) => {
        e.preventDefault()
        void openExternalUrl(url)
      }}
    >
      <ExternalLink className="mr-3 h-5 w-5 text-ink-3" aria-hidden />
      View attestation on EAS
    </DropdownMenuItem>
  )
}

export default OpenEasAttestationMenuItem
