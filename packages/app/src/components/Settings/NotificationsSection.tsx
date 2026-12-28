import { useCallback, useEffect, useState, type FC } from 'react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { readPremium } from '~/billing/premiumReading'
import {
  fetchNotifications,
  updateNotifications,
  type NotificationsResponse,
} from '~/helpers/billingApi'
import { SettingFact, SettingRow, SettingRows } from '~/components/ui/switch'
import { useSwitchSave } from './useSwitchSave'
import { useFeature } from '~/helpers/features'

type Preferences = NotificationsResponse['preferences']

/**
 * One row per email PermaPress sends (0221): a switch, or a fact for one the owner can't turn
 * off. The address comes from the Stripe customer; there is no email field.
 */
const NotificationsSection: FC = () => {
  const { billingEnabled, token, status, error: statusError } = useBillingSession()
  const [address, setAddress] = useState<string | null>(null)
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [error, setError] = useState<string | null>(null)
  const republishOn = useFeature('archive-migration')
  const feedLinkOn = useFeature('feed-link-back')

  useEffect(() => {
    setError(null)
    if (!token) {
      setPreferences(null)
      return
    }
    let cancelled = false
    fetchNotifications(token)
      .then((res) => {
        if (cancelled) return
        setAddress(res.address)
        setPreferences(res.preferences)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const save = useCallback(
    async (key: keyof Preferences, next: boolean) => {
      if (!token) throw new Error('Sign in under Premium first')
      const res = await updateNotifications(token, { [key]: next })
      setAddress(res.address)
      return res.preferences
    },
    [token],
  )
  const flip = useSwitchSave<Preferences, keyof Preferences>({
    value: preferences,
    setValue: setPreferences,
    save,
  })

  if (!billingEnabled) return null

  // Without an address, what to say turns on Premium; a status not yet loaded, or one that
  // failed, is not "never Premium" (G21-02).
  const reading = readPremium(token, status, statusError)

  let body
  if (!token) {
    body = (
      <p className="text-[12.5px] text-ink-3">
        Sign in under Premium to see which emails PermaPress sends you.
      </p>
    )
  } else if (error) {
    body = <p className="text-[12.5px] text-ink-3">Couldn’t load your notifications: {error}</p>
  } else if (!preferences || (!address && reading === 'loading')) {
    body = <p className="text-[12.5px] text-ink-3">Loading…</p>
  } else if (!address && reading === 'failed') {
    body = (
      <p className="text-[12.5px] text-ink-3">
        Couldn’t load your Premium status, so we can’t say where PermaPress emails you.
      </p>
    )
  } else if (!address && reading === 'never') {
    body = (
      <p className="text-[12.5px] text-ink-3">
        PermaPress emails you only once you have Premium, at the address you give at checkout.
      </p>
    )
  } else {
    body = (
      <>
        <p className="max-w-[40rem] text-[12.5px] text-ink-3">
          {address ? (
            <>
              Emails go to <b className="font-bold text-ink">{address}</b>, the address on your
              Premium subscription. Change it in Manage subscription.
            </>
          ) : (
            <>
              Your Premium subscription has no email address, so PermaPress can’t email you. Add one
              in Manage subscription.
            </>
          )}
        </p>
        <SettingRows className="mt-3.5">
          <SettingRow
            label="Support changes"
            sentence="An email when PermaPress support changes, turns on or turns off one of your Auto-publish feeds."
            checked={preferences.supportChanges}
            onCheckedChange={(next) =>
              void flip({
                key: 'supportChanges',
                next,
                label: 'Support changes',
                done: next ? 'Support changes emails on.' : 'Support changes emails off.',
              })
            }
          />
          <SettingRow
            label="Support requests"
            sentence="An email when PermaPress support asks you to do something in the app. The request waits there either way."
            checked={preferences.supportRequests}
            onCheckedChange={(next) =>
              void flip({
                key: 'supportRequests',
                next,
                label: 'Support requests',
                done: next ? 'Support requests emails on.' : 'Support requests emails off.',
              })
            }
          />
          {republishOn && preferences.republish !== undefined ? (
            <SettingRow
              label="Re-publish"
              sentence="When a Re-publish finishes, or stops because the Auto-publish key isn't active."
              checked={preferences.republish}
              onCheckedChange={(next) =>
                void flip({
                  key: 'republish',
                  next,
                  label: 'Re-publish',
                  done: next ? 'Re-publish emails on.' : 'Re-publish emails off.',
                })
              }
            />
          ) : null}
          {feedLinkOn && preferences.feedLink !== undefined ? (
            <SettingRow
              label="Held for a link"
              sentence="An email when new items are held because their site doesn’t link to your PermaPress page."
              checked={preferences.feedLink}
              onCheckedChange={(next) =>
                void flip({
                  key: 'feedLink',
                  next,
                  label: 'Held for a link',
                  done: next ? 'Held for a link emails on.' : 'Held for a link emails off.',
                })
              }
            />
          ) : null}
          <SettingFact
            label="Premium ended"
            sentence="An email listing the Auto-publish feeds turned off when Premium ends."
            fact="Always sent"
          />
        </SettingRows>
      </>
    )
  }

  return (
    <section>
      {body}
    </section>
  )
}

export default NotificationsSection
