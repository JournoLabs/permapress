import { useEffect, type FC } from 'react'
import { useNavigate } from 'react-router'
import { signIn, useWalletSession } from '~/wallet'
import { useBillingSession } from '~/billing/BillingSessionContext'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { Button } from '~/components/ui/button'
import { supportRequestStore, useSupportRequestState } from '~/helpers/supportRequestStore'
import { useSupportSession } from '~/support/SupportSessionContext'

/**
 * Where a support request's email and the Running card lead (0261). Signed in with a session, it
 * opens the request over Posts, or stays to say there is none or that the read failed. Otherwise it
 * says what's needed and offers the one step: a request is read with the billing session, which
 * nothing here starts without the author.
 */
const SupportRequestPage: FC = () => {
  const navigate = useNavigate()
  const session = useWalletSession()
  const address = session?.address.toLowerCase()
  const { token, sessionAddress, ensureSession, loading } = useBillingSession()
  const support = useSupportSession().active
  const { readFor, request: held, failed } = useSupportRequestState()
  const ready = Boolean(address && token && sessionAddress === address)

  // Until the host has asked for this session, the store holds the last one's answer.
  const current = ready && readFor === token
  const request = current ? held : undefined

  useEffect(() => {
    if (!ready || !(request || support)) return
    // Support mode never reads a request (0261), so there is nothing to wait for.
    if (!support) supportRequestStore.open()
    navigate('/posts', { replace: true })
  }, [ready, request, support, navigate])

  let body
  if (!session) {
    body = (
      <>
        <p className="max-w-[40rem] text-[14px] text-ink-2">
          Sign in with the account that has Premium to see what PermaPress support asked for.
        </p>
        <Button type="button" size="verb" className="mt-4" onClick={() => void signIn()}>
          Sign in
        </Button>
      </>
    )
  } else if (!ready) {
    body = (
      <>
        <p className="max-w-[40rem] text-[14px] text-ink-2">
          Continue to read the request. PermaPress checks it’s you first.
        </p>
        <Button type="button" size="verb" className="mt-4" disabled={loading} onClick={() => void ensureSession()}>
          {loading ? 'Checking…' : 'Continue'}
        </Button>
      </>
    )
  } else {
    body = (
      <p className="text-[12.5px] text-ink-3" role="status">
        {request === null
          ? 'Nothing is waiting on you.'
          : current && failed
            ? 'Couldn’t check for a request. Reload to try again.'
            : 'Opening…'}
      </p>
    )
  }

  return (
    <PageContainer>
      <PageHeader title="Support request" description="What PermaPress support asked you to do." />
      {body}
    </PageContainer>
  )
}

export default SupportRequestPage
