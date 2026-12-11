import { FC } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { WalletAccountDetails } from '~/components/Wallet/WalletAccountDetails'
import PremiumSubscriptionSection from '~/components/Settings/PremiumSubscriptionSection'
import NotificationsSection from '~/components/Settings/NotificationsSection'
import VersionsSection from '~/components/Settings/VersionsSection'
import { useBillingSession } from '~/billing/BillingSessionContext'
import HandlesSection from '~/components/Settings/HandlesSection'
import { useFeatureState, type FeatureName } from '~/helpers/features'
import { cn } from '~/lib/utils'
import {
  DEFAULT_SETTINGS_TAB,
  findSettingsTab,
  settingsIndexPath,
  settingsPath,
  settingsTabPending,
  visibleSettingsTabs,
  type SettingsTab,
  type SettingsTabDef,
} from './settingsTabs'

/**
 * The tabs this build shows, and whether a flagged tab is still waiting on the API: its
 * capabilities, or a signed-in tester's list (0305). A tab behind a flag adds its read here.
 */
function useSettingsTabs(): { tabs: SettingsTabDef[]; pending: (name: FeatureName) => boolean } {
  const { billingEnabled } = useBillingSession()
  const features: Partial<Record<FeatureName, { on: boolean; pending: boolean }>> = {
    handles: useFeatureState('handles'),
  }
  return {
    tabs: visibleSettingsTabs({ billingEnabled, featureOn: (name) => features[name]?.on ?? false }),
    pending: (name) => billingEnabled && (features[name]?.pending ?? false),
  }
}

const AccountsTab: FC = () => (
  <section>
    <p className="text-sm text-ink-2">
      Your wallet, and the publishing account PermaPress publishes from. Connect your wallet from the
      header.
    </p>
    <div className="mt-4">
      <WalletAccountDetails />
    </div>
  </section>
)

const PANELS: Record<SettingsTab, FC> = {
  accounts: AccountsTab,
  premium: PremiumSubscriptionSection,
  handles: HandlesSection,
  notifications: NotificationsSection,
  versions: VersionsSection,
}

/** `/settings` opens Accounts, or Premium for a Stripe return that carries `billing` (0286). */
export const SettingsIndexRedirect: FC = () => {
  const { search } = useLocation()
  return <Navigate to={settingsIndexPath(search)} replace />
}

/** One Settings page for web and desktop (G16-11), one section per tab (0286). */
const SettingsPage: FC = () => {
  const { tab: segment } = useParams()
  const { tabs, pending } = useSettingsTabs()
  const current = findSettingsTab(segment, tabs)

  if (!current && settingsTabPending(segment, pending)) return <PageContainer>{null}</PageContainer>
  if (!current) return <Navigate to={settingsPath(DEFAULT_SETTINGS_TAB)} replace />

  const Panel = PANELS[current.id]

  return (
    <PageContainer>
      <PageHeader title="Settings" description={null} />
      <nav
        role="tablist"
        aria-label="Settings"
        // `contain: inline-size` keeps the tabs' width out of the page's, so on a narrow screen the
        // strip scrolls sideways and the page does not (0286).
        className="mt-6 flex items-end gap-0.5 overflow-x-auto border-b border-rule [contain:inline-size] [scrollbar-width:none]"
      >
        {tabs.map((tab) => {
          const selected = tab.id === current.id
          return (
            <Link
              key={tab.id}
              to={settingsPath(tab.id)}
              role="tab"
              id={`settings-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls="settings-panel"
              className={cn(
                // Tabs are ink: the selected tab is ink text over a 2px ink rule (0201, 0286).
                '-mb-px whitespace-nowrap rounded-t-[6px] border-b-2 border-transparent px-3 pt-2.5 pb-[9px] text-[14px] font-semibold text-ink-2 no-underline hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                selected && 'border-ink font-bold text-ink',
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>
      <div
        id="settings-panel"
        role="tabpanel"
        aria-labelledby={`settings-tab-${current.id}`}
        className="mt-6 text-ink"
      >
        <Panel />
      </div>
    </PageContainer>
  )
}

export default SettingsPage
