import type { FeatureName } from '~/helpers/features'

/**
 * Settings shows one section at a time behind tabs, each its own route (0286). A tab that ships
 * dark names its flag in `feature`; `useSettingsTabs` reads it with `useFeature`.
 */
export type SettingsTab = 'accounts' | 'premium' | 'handles' | 'notifications' | 'versions'

export type SettingsTabDef = {
  id: SettingsTab
  label: string
  /** Premium and Notifications draw nothing in a build without billing, so their tabs go too. */
  needsBilling?: boolean
  feature?: FeatureName
}

export const SETTINGS_TABS: readonly SettingsTabDef[] = [
  { id: 'accounts', label: 'Accounts' },
  { id: 'premium', label: 'Premium', needsBilling: true },
  { id: 'handles', label: 'Handles', needsBilling: true, feature: 'handles' },
  { id: 'notifications', label: 'Notifications', needsBilling: true },
  { id: 'versions', label: 'Versions' },
]

export const DEFAULT_SETTINGS_TAB: SettingsTab = 'accounts'

/** The route of one tab, with any query parameters on it. */
export function settingsPath(tab: SettingsTab, params?: Record<string, string>): string {
  const qs = new URLSearchParams(params ?? {}).toString()
  return qs ? `/settings/${tab}?${qs}` : `/settings/${tab}`
}

/** The tabs this build shows, in order. */
export function visibleSettingsTabs(gates: {
  billingEnabled: boolean
  featureOn: (name: FeatureName) => boolean
}): SettingsTabDef[] {
  return SETTINGS_TABS.filter(
    (tab) =>
      (!tab.needsBilling || gates.billingEnabled) && (!tab.feature || gates.featureOn(tab.feature)),
  )
}

/** The tab a `:tab` segment names, if this build shows it. */
export function findSettingsTab(
  segment: string | undefined,
  tabs: readonly SettingsTabDef[],
): SettingsTabDef | null {
  return tabs.find((tab) => tab.id === segment) ?? null
}

/**
 * A segment naming a flagged tab whose capabilities the API hasn't answered for yet (0171): the
 * page waits on it rather than sending a link to `/settings/handles` on to Accounts.
 */
export function settingsTabPending(segment: string | undefined, pending: (name: FeatureName) => boolean): boolean {
  const tab = SETTINGS_TABS.find((t) => t.id === segment)
  return !!tab?.feature && pending(tab.feature)
}

/**
 * Where bare `/settings` goes: Accounts. A Stripe return from before tabs carries `billing`, so
 * it lands on Premium, where that parameter is read.
 */
export function settingsIndexPath(search: string): string {
  const params = new URLSearchParams(search)
  const tab: SettingsTab = params.has('billing') ? 'premium' : DEFAULT_SETTINGS_TAB
  return settingsPath(tab, Object.fromEntries(params))
}
