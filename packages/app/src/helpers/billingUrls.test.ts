import { afterEach, describe, expect, test } from 'bun:test'
import { billingSettingsUrl } from './billingUrls'

const g = globalThis as { window?: unknown }
const original = g.window

function stubWindow(desktop: boolean): void {
  g.window = {
    location: { origin: desktop ? 'file://' : 'https://app.permapress.xyz', pathname: '/index.html' },
    ...(desktop ? { desktop: {} } : {}),
  }
}

afterEach(() => {
  g.window = original
})

describe('billingSettingsUrl (0286)', () => {
  test('web returns to the Premium tab with billing on that route', () => {
    stubWindow(false)
    expect(billingSettingsUrl('premium', { billing: 'success' })).toBe(
      'https://app.permapress.xyz/settings/premium?billing=success',
    )
    expect(billingSettingsUrl('premium')).toBe('https://app.permapress.xyz/settings/premium')
  })

  test('desktop returns to the tab under its hash route', () => {
    stubWindow(true)
    expect(billingSettingsUrl('premium', { billing: 'cancel' })).toBe(
      'file:///index.html#/settings/premium?billing=cancel',
    )
  })
})
