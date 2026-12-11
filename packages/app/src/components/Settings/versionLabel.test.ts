import { describe, expect, test } from 'bun:test'
import { formatDeployedVersion } from './versionLabel'

describe('formatDeployedVersion', () => {
  test('pairs the version with the short sha', () => {
    expect(formatDeployedVersion('1284', '6da06ce0123456789')).toBe('1284 · 6da06ce')
  })

  test('a build without a version is local', () => {
    expect(formatDeployedVersion(undefined, undefined)).toBe('Local')
    expect(formatDeployedVersion(null, 'abc')).toBe('Local')
  })
})
