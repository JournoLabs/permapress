import { type FC, type FormEvent, type ReactNode, useState } from 'react'
import { Button } from '~/components/ui/button'
import { Wordmark } from '~/components/imprint'
import { getMarketingApplyUrl } from '~/helpers/betaAccess'

const GateFrame: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="flex min-h-dvh flex-col bg-paper text-ink">
    <header className="flex h-14 shrink-0 items-center border-b border-rule px-[18px]">
      <Wordmark />
    </header>
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-[26rem]">
        {children}
      </div>
    </main>
  </div>
)

type Props = {
  error: string | null
  onRedeem: (code: string) => Promise<boolean>
}

/**
 * Temporary private-beta unlock (0104). Not the long-term logged-out shell (0079 / 0095).
 */
const BetaInviteGate: FC<Props> = ({ error, onRedeem }) => {
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const applyHref = getMarketingApplyUrl()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      // The context sets `error` for every failure, server reason included (G15-09).
      await onRedeem(code)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <GateFrame>
      <h1 className="text-[22px] font-bold tracking-tight text-ink">Private beta</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">
        PermaPress is invite-only while we work with a small first group. Enter the code from
        your approval email.
      </p>

      <form className="mt-7 space-y-4" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div>
          <label htmlFor="beta-invite-code" className="block text-[12.5px] font-semibold text-ink">
            Invite code
          </label>
          <input
            id="beta-invite-code"
            name="code"
            type="text"
            autoComplete="one-time-code"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={submitting}
            className="mt-1.5 w-full rounded-md border border-field bg-paper px-3 py-2 text-[14.5px] text-ink outline-none transition-[border-width,border-color] hover:border-line focus-visible:border-2 focus-visible:border-ink"
          />
        </div>

        {error && (
          <p className="text-[13.5px] text-danger" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" size="verb" disabled={submitting} className="w-full">
          {submitting ? 'Checking…' : 'Enter the beta'}
        </Button>
      </form>

      <p className="mt-6 text-[13.5px] leading-relaxed text-ink-3">
        No code yet?{' '}
        <a
          href={applyHref}
          className="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-ink-2"
        >
          Apply for the beta
        </a>
        .
      </p>
    </GateFrame>
  )
}

/** The stored invite couldn't be checked. It is kept, so this asks for no code. */
export const BetaInviteUnchecked: FC<{ checking: boolean; onTryAgain: () => void }> = ({
  checking,
  onTryAgain,
}) => (
  <GateFrame>
    <h1 className="text-[22px] font-bold tracking-tight text-ink">Couldn’t check your invite</h1>
    <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">
      PermaPress didn’t answer. Your invite is still saved in this browser, so you don’t need a new
      code.
    </p>
    <Button type="button" size="verb" disabled={checking} className="mt-7 w-full" onClick={onTryAgain}>
      {checking ? 'Checking…' : 'Try again'}
    </Button>
  </GateFrame>
)

export default BetaInviteGate
