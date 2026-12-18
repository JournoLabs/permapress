import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { PLATFORMS, platformForHost, platformForUrl } from './platforms'

describe('platformForUrl (0318)', () => {
  test('a listed host and its www. form', () => {
    expect(platformForUrl('https://linkedin.com/in/someone')?.mark).toBe('linkedin.png')
    expect(platformForUrl('https://www.linkedin.com/in/someone')?.mark).toBe('linkedin.png')
    expect(platformForUrl('https://WWW.GitHub.com/someone')?.name).toBe('GitHub')
  })

  test('subdomains of a listed host', () => {
    expect(platformForUrl('https://uk.linkedin.com/in/someone')?.name).toBe('LinkedIn')
    expect(platformForUrl('https://gist.github.com/someone')?.name).toBe('GitHub')
  })

  test('every host a platform lists', () => {
    expect(platformForUrl('https://lnkd.in/abc')?.name).toBe('LinkedIn')
    expect(platformForUrl('https://bsky.app/profile/someone')?.name).toBe('Bluesky')
    expect(platformForUrl('https://mastodon.social/@someone')?.name).toBe('Mastodon')
    expect(platformForUrl('https://mastodon.online/@someone')?.name).toBe('Mastodon')
    expect(platformForUrl('https://dribbble.com/someone')?.name).toBe('Dribbble')
  })

  test('platforms whose guidelines refuse a third party their mark are not listed', () => {
    for (const url of ['https://facebook.com/a', 'https://tiktok.com/@a', 'https://youtube.com/@a', 'https://x.com/a']) {
      expect(platformForUrl(url)).toBeNull()
    }
  })

  test('hosts that only look like a listed one, and links that are not URLs', () => {
    expect(platformForUrl('https://notlinkedin.com/in/someone')).toBeNull()
    expect(platformForUrl('https://linkedin.com.example.com/')).toBeNull()
    expect(platformForUrl('https://someone.github.io/')).toBeNull()
    expect(platformForUrl('https://example.com/')).toBeNull()
    expect(platformForUrl('not a url')).toBeNull()
    expect(platformForHost('')).toBeNull()
  })

  test('a trailing dot and stray case', () => {
    expect(platformForHost('LinkedIn.com.')?.name).toBe('LinkedIn')
  })

  test('every listed mark is a file the app holds', () => {
    const marks = join(import.meta.dir, '../../app/src/assets/platform-marks')
    for (const p of PLATFORMS) expect(existsSync(join(marks, p.mark))).toBe(true)
  })
})
