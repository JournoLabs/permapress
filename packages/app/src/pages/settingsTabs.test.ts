import { describe, expect, test } from 'bun:test'
import {
  SETTINGS_TABS,
  findSettingsTab,
  settingsIndexPath,
  settingsPath,
  settingsTabPending,
  visibleSettingsTabs,
} from './settingsTabs'

const ids = (tabs: { id: string }[]) => tabs.map((tab) => tab.id)

describe('Settings tabs (0286)', () => {
  test('five tabs, Accounts first', () => {
    expect(ids([...SETTINGS_TABS])).toEqual(['accounts', 'premium', 'handles', 'notifications', 'versions'])
  })

  test('each tab is a route', () => {
    expect(settingsPath('premium')).toBe('/settings/premium')
    expect(settingsPath('premium', { billing: 'success' })).toBe('/settings/premium?billing=success')
  })

  test('/settings opens Accounts', () => {
    expect(settingsIndexPath('')).toBe('/settings/accounts')
  })

  test('/settings with billing opens Premium and keeps the parameter', () => {
    expect(settingsIndexPath('?billing=cancel')).toBe('/settings/premium?billing=cancel')
  })

  test('a build without billing shows no Premium or Notifications tab', () => {
    const tabs = visibleSettingsTabs({ billingEnabled: false, featureOn: () => true })
    expect(ids(tabs)).toEqual(['accounts', 'versions'])
    expect(findSettingsTab('premium', tabs)).toBeNull()
  })

  test('Handles shows only where its flag is on (0291)', () => {
    const on = visibleSettingsTabs({ billingEnabled: true, featureOn: (name) => name === 'handles' })
    expect(ids(on)).toEqual(['accounts', 'premium', 'handles', 'notifications', 'versions'])
    const off = visibleSettingsTabs({ billingEnabled: true, featureOn: () => false })
    expect(findSettingsTab('handles', off)).toBeNull()
  })

  test('a link to a flagged tab waits for the API instead of redirecting', () => {
    expect(settingsTabPending('handles', () => true)).toBe(true)
    expect(settingsTabPending('handles', () => false)).toBe(false)
    expect(settingsTabPending('premium', () => true)).toBe(false)
    expect(settingsTabPending('nope', () => true)).toBe(false)
  })

  test('with billing every unflagged tab shows', () => {
    const tabs = visibleSettingsTabs({ billingEnabled: true, featureOn: () => false })
    expect(ids(tabs)).toEqual(['accounts', 'premium', 'notifications', 'versions'])
    expect(findSettingsTab('versions', tabs)?.label).toBe('Versions')
    expect(findSettingsTab('nope', tabs)).toBeNull()
    expect(findSettingsTab(undefined, tabs)).toBeNull()
  })
})
