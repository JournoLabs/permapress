import { type FC, useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useWalletSession } from '~/wallet'
import { useBillingSession } from '~/billing/BillingSessionContext'
import {
  createBillingCheckout,
  createBillingPortal,
  fetchSupportAccess,
  type SupportAccessResponse,
} from '~/helpers/billingApi'
import { billingSettingsUrl, openStripeUrl } from '~/helpers/billingUrls'
import { failureToast, outcomeToast } from '~/helpers/toast'
import { premiumStatusLine, readPremium } from '~/billing/premiumReading'
import { Button } from '~/components/ui/button'
import PublishAllowanceLine from './PublishAllowanceLine'
import SupportAccessNotice from './SupportAccessNotice'

const PremiumSubscriptionSection: FC = () => {
  const session = useWalletSession()
  const {
    billingEnabled,
    token,
    status,
    loading,
    error,
    ensureSession,
    refreshStatus,
  } = useBillingSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const [supportAccess, setSupportAccess] = useState<SupportAccessResponse | null>(null)
  // `none` is the API's 404: the wallet was never Premium (0219), so no notice and the checkout
  // line instead. A failed load is not that (G21-02).
  const [accessLoad, setAccessLoad] = useState<'loading' | 'none' | 'loaded' | { failed: string }>(
    'loading',
  )

  useEffect(() => {
    if (!token) {
      setSupportAccess(null)
      setAccessLoad('none')
      return
    }
    setAccessLoad('loading')
    let cancelled = false
    fetchSupportAccess(token)
      .then((access) => {
        if (cancelled) return
        setSupportAccess(access)
        setAccessLoad(access ? 'loaded' : 'none')
      })
      .catch((err) => {
        if (!cancelled) setAccessLoad({ failed: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [token, status?.status])

  useEffect(() => {
    const billing = searchParams.get('billing')
    if (billing !== 'success' && billing !== 'cancel') return
    if (billing === 'success') {
      outcomeToast('Subscription updated.')
      void (async () => {
        await ensureSession()
        await refreshStatus()
      })()
    } else {
      outcomeToast('Checkout canceled.')
    }
    const next = new URLSearchParams(searchParams)
    next.delete('billing')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, refreshStatus, ensureSession])

  const handleSubscribe = useCallback(async () => {
    const tok = await ensureSession()
    if (!tok) return
    const successUrl = billingSettingsUrl('premium', { billing: 'success' })
    const cancelUrl = billingSettingsUrl('premium', { billing: 'cancel' })
    try {
      const url = await createBillingCheckout(tok, successUrl, cancelUrl)
      openStripeUrl(url)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      failureToast(msg)
    }
  }, [ensureSession])

  const handlePortal = useCallback(async () => {
    const tok = await ensureSession()
    if (!tok) return
    const returnUrl = billingSettingsUrl('premium')
    try {
      const url = await createBillingPortal(tok, returnUrl)
      openStripeUrl(url)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      failureToast(msg)
    }
  }, [ensureSession])

  if (!billingEnabled) {
    return null
  }

  const reading = readPremium(token, status, error)
  const isPaid = reading === 'premium'
  // Subscribe only when the API says this wallet isn't Premium, or before sign-in; never while
  // its status is loading or failed to load.
  const canSubscribe = reading === 'never' || reading === 'lapsed' || reading === 'signed-out'
  const periodEnd =
    status && status.status !== 'none' && status.currentPeriodEnd != null
      ? new Date(status.currentPeriodEnd * 1000).toLocaleString()
      : null

  return (
    <section>
      <p className="text-sm text-ink-2">
        Subscribe with Stripe. Sign in with your connected wallet so the same plan
        works on web and desktop. If you have an invite code, enter it on the Stripe Checkout page.
      </p>
      <div className="mt-4 space-y-3">
        {!session && (
          <p className="text-sm text-ink-3">Connect your wallet in the header to manage billing.</p>
        )}
        {session && (
          <>
            <div className="text-sm text-ink">
              <span className="font-medium">Status: </span>
              {loading ? 'Loading…' : premiumStatusLine(reading, status)}
            </div>
            {periodEnd && (
              <p className="text-xs text-ink-3">
                Current period ends {periodEnd}
                {status && status.status !== 'none' && status.cancelAtPeriodEnd ? ' (cancels at period end)' : ''}
              </p>
            )}
            {token && <PublishAllowanceLine token={token} />}
            {error && <p className="text-sm text-ink-2">{error}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              {canSubscribe && (
                <Button type="button" size="verb" disabled={loading} onClick={() => void handleSubscribe()}>
                  Subscribe
                </Button>
              )}
              {isPaid && (
                <Button type="button" variant="outline" disabled={loading} onClick={() => void handlePortal()}>
                  Manage subscription
                </Button>
              )}
              {!token && (
                <Button type="button" variant="ghost" disabled={loading} onClick={() => void ensureSession()}>
                  Sign in
                </Button>
              )}
            </div>
            {typeof accessLoad === 'object' ? (
              <p className="text-sm text-ink-2">
                Couldn’t load your support access settings: {accessLoad.failed}
              </p>
            ) : null}
            {!isPaid && accessLoad === 'none' ? (
              <p className="max-w-[40rem] text-[12.5px] text-ink-3">
                Premium includes setup help: PermaPress support can change and turn on your
                Auto-publish. You can limit or turn this off in Settings at any time.
              </p>
            ) : null}
            {token && supportAccess ? (
              <SupportAccessNotice
                token={token}
                access={supportAccess}
                setAccess={setSupportAccess}
                premiumActive={reading !== 'lapsed' && reading !== 'never'}
              />
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}

export default PremiumSubscriptionSection
