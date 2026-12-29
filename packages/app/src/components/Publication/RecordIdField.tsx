import { useEffect, useState, type FC } from 'react'
import { isSeedUid } from '@permapress/imprint'
import { underlineActionClass } from '~/components/ui/button'

/** The title's full record ID, which a Reader's settings ask for. Nothing until the first Publish. */
const RecordIdField: FC<{ seedUid?: string }> = ({ seedUid }) => {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(t)
  }, [copied])
  if (!isSeedUid(seedUid)) return null
  const id = seedUid.trim().toLowerCase()
  return (
    <div className="mt-8">
      <p className="text-[13px] font-semibold text-ink">ID</p>
      <p className="mt-2 break-all font-mono text-[12px] text-ink-2">{id}</p>
      <p className="mt-1 max-w-[60ch] text-[13px] leading-relaxed text-ink-3">
        This title’s full record ID. A Reader on your own server asks for it.
      </p>
      <button
        type="button"
        className={`mt-2 text-[13px] ${underlineActionClass}`}
        onClick={() =>
          void navigator.clipboard?.writeText(id).then(
            () => setCopied(true),
            // Refused: the ID stays on the page to select by hand.
            () => {},
          )
        }
      >
        {copied ? 'Copied' : 'Copy ID'}
      </button>
    </div>
  )
}

export default RecordIdField
