import { FC, useCallback, useState } from 'react'
import { Check, ClipboardCopy, ExternalLink } from 'lucide-react'
import { explorerAddressUrl, shortenHex } from '@permapress/imprint'
import { appChainProfile } from '~/helpers/chain'
import { cn } from '~/lib/utils'

type AddressRowProps = {
  label: string
  address: string | null
}

export const AddressRow: FC<AddressRowProps> = ({ label, address }) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }, [address])

  const explorerUrl = address ? explorerAddressUrl(address, appChainProfile) : null

  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-ink-2">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <code
          className={cn(
            'truncate font-mono text-sm',
            address ? 'text-ink' : 'text-ink-3',
          )}
          title={address ?? undefined}
        >
          {address ? shortenHex(address) : '—'}
        </code>
        {address ? (
          <>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="shrink-0 rounded p-1 text-ink-2 hover:bg-wash hover:text-ink"
              aria-label={`Copy ${label}`}
            >
              {copied ? (
                <Check className="h-4 w-4 text-ink" aria-hidden />
              ) : (
                <ClipboardCopy className="h-4 w-4" aria-hidden />
              )}
            </button>
            {explorerUrl ? (
              <a
                href={explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded p-1 text-ink-2 hover:bg-wash hover:text-ink"
                aria-label={`View ${label} on explorer`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
