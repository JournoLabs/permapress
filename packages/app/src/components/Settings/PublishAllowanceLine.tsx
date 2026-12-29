import { type FC, useEffect, useState } from 'react'
import { fetchPublishAllowance, type PublishAllowance } from '~/helpers/billingApi'
import { formatUploadBytes } from '~/helpers/publishCost'

/** What this wallet has published of what it may (0354). Nothing while there is no allowance to show. */
const PublishAllowanceLine: FC<{ token: string }> = ({ token }) => {
  const [allowance, setAllowance] = useState<PublishAllowance | null>(null)

  useEffect(() => {
    let live = true
    setAllowance(null)
    fetchPublishAllowance(token)
      .then((read) => {
        if (live) setAllowance(read)
      })
      .catch((err) => console.warn('fetchPublishAllowance failed', err))
    return () => {
      live = false
    }
  }, [token])

  if (!allowance) return null
  return (
    <p className="text-sm text-ink-2">
      {`You have used ${formatUploadBytes(allowance.usedBytes)} of the ${formatUploadBytes(allowance.limitBytes)} you can publish in 30 days.`}
    </p>
  )
}

export default PublishAllowanceLine
