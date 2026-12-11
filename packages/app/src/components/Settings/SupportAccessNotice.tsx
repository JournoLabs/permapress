import { useCallback, type Dispatch, type FC, type SetStateAction } from 'react'
import { updateSupportAccess, type SupportAccessResponse } from '~/helpers/billingApi'
import { SettingRow, SettingRows } from '~/components/ui/switch'
import { useSwitchSave } from './useSwitchSave'

type SwitchKey = 'enabled' | 'canCreate' | 'canTurnOn'

/**
 * What PermaPress support may do with the owner's Auto-publish, and the owner's three switches
 * (0219). Worded for the first release, which covers feeds that are off (0224); 0219's wording
 * returns when Update ships. The off paragraph is 0225's.
 */
const SupportAccessNotice: FC<{
  token: string
  access: SupportAccessResponse
  setAccess: Dispatch<SetStateAction<SupportAccessResponse | null>>
  premiumActive: boolean
}> = ({ token, access, setAccess, premiumActive }) => {
  const save = useCallback(
    (key: SwitchKey, next: boolean) => updateSupportAccess(token, { [key]: next }),
    [token],
  )
  const flip = useSwitchSave<SupportAccessResponse, SwitchKey>({
    value: access,
    setValue: setAccess,
    save,
  })

  return (
    <div className="mt-6 text-ink">
      <h4 className="text-[13.5px] font-bold tracking-tight">
        PermaPress support can work on your Auto-publish
      </h4>
      {premiumActive ? null : (
        <p className="mt-1.5 max-w-[40rem] text-sm text-ink-2">
          Support can’t work on your Auto-publish while Premium is off. Your choices below are kept
          for when it’s back.
        </p>
      )}
      <p className="mt-1.5 max-w-[40rem] text-sm text-ink-2">
        Support can set up your Auto-publish feeds, change ones that are off, run tests and turn
        Auto-publish off. We email you when support changes something. Support can’t create
        publications or identities, delete an Auto-publish or see your billing.
      </p>
      <SettingRows className="mt-3.5">
        <SettingRow
          label="Support access"
          sentence="Support can change and test your Auto-publish feeds while they’re off."
          checked={access.enabled}
          onCheckedChange={(next) =>
            void flip({
              key: 'enabled',
              next,
              label: 'Support access',
              done: next ? 'Support access on.' : 'Support access off.',
            })
          }
        />
        <SettingRow
          sub
          label="Create Auto-publish"
          sentence="Support can set up an Auto-publish for a publication you already have. It starts off."
          checked={access.canCreate}
          disabled={!access.enabled}
          onCheckedChange={(next) =>
            void flip({
              key: 'canCreate',
              next,
              label: 'Create Auto-publish',
              done: next ? 'Support can create Auto-publish.' : 'Support can’t create Auto-publish.',
            })
          }
        />
        <SettingRow
          sub
          label="Turn on"
          sentence="Support can turn an Auto-publish on and try failed items again. They then publish under your name."
          checked={access.canTurnOn}
          disabled={!access.enabled}
          onCheckedChange={(next) =>
            void flip({
              key: 'canTurnOn',
              next,
              label: 'Turn on',
              done: next ? 'Support can turn Auto-publish on.' : 'Support can’t turn Auto-publish on.',
            })
          }
        />
      </SettingRows>
      {access.enabled ? null : (
        <>
          <p className="mt-3.5 max-w-[40rem] text-sm text-ink-2">
            Support access is off. PermaPress support can’t change your Auto-publish, and can’t turn
            this back on. Only you can.
          </p>
          <p className="mt-1.5 max-w-[40rem] text-sm text-ink-2">
            {/* 0225: turning one feed off keeps the key; only Disconnect automation removes it. */}
            Anything already on keeps running. To stop PermaPress publishing for you, use{' '}
            <b className="font-bold text-ink">Disconnect automation</b> on any Auto-publish page.
            That removes PermaPress’s key from your account and turns off every Auto-publish.
          </p>
        </>
      )}
    </div>
  )
}

export default SupportAccessNotice
