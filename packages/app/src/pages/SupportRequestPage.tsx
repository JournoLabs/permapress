import { useEffect, type FC } from 'react'
import { useNavigate } from 'react-router'
import { useActiveAccount } from 'thirdweb/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { Button } from '~/components/ui/button'
import { useImprintSignIn } from '~/components/Wallet/ImprintConnectButton'
import { supportRequestStore, useSupportRequestState } from '~/helpers/supportRequestStore'

/**
 * Where a support request's email and the Running card lead (0261). Signed in with a session, it
 * opens the request over Posts. Otherwise it says what's needed and offers the one step: a request
 * is read with the billing session, which nothing here starts without the author.
 */
const SupportRequestPage: FC = () => {
  const navigate = useNavigate()
  const account = useActiveAccount()
  const address = account?.address?.toLowerCase()
  const { token, sessionAddress, ensureSession, loading } = useBillingSession()
  const { signIn } = useImprintSignIn()
  const { request } = useSupportRequestState()
  const ready = Boolean(address && token && sessionAddress === address)

  useEffect(() => {
    if (!ready) return
    supportRequestStore.openWhenLoaded()
    navigate('/posts', { replace: true })
  }, [ready, navigate])

  let body
  if (!account) {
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
    body = <p className="text-[12.5px] text-ink-3">{request === null ? 'Nothing is waiting on you.' : 'Opening…'}</p>
  }

  return (
    <PageContainer>
      <PageHeader title="Support request" description="What PermaPress support asked you to do." />
      {body}
    </PageContainer>
  )
}

export default SupportRequestPage
