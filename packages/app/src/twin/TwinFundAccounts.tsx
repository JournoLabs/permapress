import { useState, type FC } from 'react'
import { Button } from '~/components/ui/button'
import { fundOnTwin, twinFundCommand, TWIN_FUND_ETH } from '~/twin/fund'

type Props = {
  /** Addresses that send transactions: the personal wallet and the publishing account. */
  addresses: Array<string | null | undefined>
}

/** Funds the connected accounts on the twin. Falls back to the CLI command if the node refuses. */
const TwinFundAccounts: FC<Props> = ({ addresses }) => {
  const unique = [...new Set(addresses.filter((a): a is string => Boolean(a)).map((a) => a.toLowerCase()))]
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')
  const [detail, setDetail] = useState<string | null>(null)
  if (unique.length === 0) return null

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={state === 'busy'}
        onClick={async () => {
          setState('busy')
          setDetail(null)
          try {
            await fundOnTwin(unique)
            setState('done')
          } catch (err) {
            setState('failed')
            setDetail(err instanceof Error ? err.message : String(err))
          }
        }}
      >
        {state === 'busy' ? 'Funding…' : `Fund ${TWIN_FUND_ETH} ETH on the twin`}
      </Button>
      {state === 'done' ? (
        <p className="text-sm text-ink-2">
          Funded {unique.length === 1 ? 'this account' : `${unique.length} accounts`}. A new{' '}
          <code>twin:up</code> resets balances.
        </p>
      ) : null}
      {state === 'failed' ? (
        <p className="text-sm text-ink-2">
          Couldn’t fund from here{detail ? ` (${detail})` : ''}. In seed-protocol, run{' '}
          <code className="break-all">{twinFundCommand(unique)}</code>
        </p>
      ) : null}
    </div>
  )
}

export default TwinFundAccounts
