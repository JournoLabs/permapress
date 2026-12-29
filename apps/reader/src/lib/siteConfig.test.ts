// Which settings a running site reads, what a build records for its function, and what the
// settings switch off.
import { describe, expect, mock, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  PERMAPRESS_SITE,
  readSiteSettings,
  siteSettingsBuild,
  SiteSettingsError,
} from '../../site-settings.mjs'
import { resolveSiteSettings, siteBrandFor, siteConfig } from './siteConfig'

mock.module('./query', () => ({ siteGetSeed: async () => null }))
const { handleApiOrigin, handlePathForSegment } = await import('./handles')

const HIDDEN = `0x${'ab12cd34'.repeat(8)}`
const built = { SITE_ADDRESS: 'built.example.org', SITE_SCOPE: 'network', SITE_HIDDEN: HIDDEN }
const run = { SITE_ADDRESS: 'run.example.org', SITE_SCOPE: 'network' }

describe('siteBrandFor', () => {
  const owner = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network' }

  test('permapress.xyz has none: its header and footer are the default', () => {
    expect(siteBrandFor(PERMAPRESS_SITE)).toBeNull()
  })

  test("an owner's network site is at home on /network, with its directories and the credit", () => {
    expect(siteBrandFor(readSiteSettings({ ...owner, SITE_NAME: 'Example Words' }))).toEqual({
      name: 'Example Words',
      homeHref: '/network',
      logoUrl: null,
      directories: true,
      credit: true,
    })
  })

  test('a titles site is at home on /, with no directories', () => {
    const site = readSiteSettings({ ...owner, SITE_SCOPE: 'titles', SITE_TITLES: HIDDEN, SITE_CREDIT: 'off' })
    expect(siteBrandFor(site)).toMatchObject({
      name: 'words.example.org',
      homeHref: '/',
      directories: false,
      credit: false,
    })
  })
})

describe('resolveSiteSettings', () => {
  test('a runtime that sets SITE_SCOPE is read whole, over what the build recorded', () => {
    const site = resolveSiteSettings({ runtime: run, built, production: true })
    expect(site.address).toBe('run.example.org')
    expect(site.hidden).toEqual(new Set())
  })

  test('a runtime that sets SITE_PERMAPRESS is read over what the build recorded', () => {
    const runtime = { SITE_PERMAPRESS: 'on' }
    expect(resolveSiteSettings({ runtime, built, production: true })).toBe(PERMAPRESS_SITE)
  })

  test('a runtime without either takes what the build recorded, and nothing of its own', () => {
    // Compose passes an unset variable as an empty string.
    const runtime = { SITE_SCOPE: '', SITE_PERMAPRESS: '', SITE_ADDRESS: 'run.example.org' }
    const site = resolveSiteSettings({ runtime, built, production: true })
    expect(site.address).toBe('built.example.org')
    expect(site.hidden).toEqual(new Set([HIDDEN]))
  })

  test('outside production, with neither, it is permapress.xyz', () => {
    expect(resolveSiteSettings({ runtime: {}, built: null, production: false })).toBe(
      PERMAPRESS_SITE,
    )
  })

  test('in production, with neither, it stops and names what is missing', () => {
    const read = () => resolveSiteSettings({ runtime: {}, built: null, production: true })
    expect(read).toThrow(SiteSettingsError)
    expect(read).toThrow('SITE_SCOPE')
  })

  test('the tests run as permapress.xyz, read once', () => {
    expect(siteConfig()).toBe(PERMAPRESS_SITE)
    expect(siteConfig()).toBe(siteConfig())
  })
})

describe('siteSettingsBuild', () => {
  /** What a run of `command` adds to Vite's `define`. */
  function defined(command: string, env: Record<string, string | undefined>) {
    let define: Record<string, string> | undefined
    siteSettingsBuild(env).hooks['astro:config:setup']({
      command,
      updateConfig: (config) => {
        define = config.vite.define
      },
    })
    return define
  }

  test('a build records the settings it read, and no other variable', () => {
    const env = {
      ...built,
      SITE_NAME: '',
      SITE_PROFILE_TOKEN: 'secret-token',
      SITE_OTHER: 'x',
      HOME: '/home/someone',
    }
    expect(defined('build', env)).toEqual({
      'import.meta.env.SITE_BUILD_ENV': JSON.stringify(built),
    })
  })

  test('never records the profile token beside SITE_PERMAPRESS', () => {
    const define = defined('build', { SITE_PERMAPRESS: 'on', SITE_PROFILE_TOKEN: 'secret-token' })
    expect(define).toEqual({
      'import.meta.env.SITE_BUILD_ENV': JSON.stringify({ SITE_PERMAPRESS: 'on' }),
    })
  })

  test('a build without settings fails', () => {
    expect(() => defined('build', {})).toThrow('SITE_SCOPE')
  })

  test('the dev server and type check need none', () => {
    expect(defined('dev', {})).toBeUndefined()
    expect(defined('sync', {})).toBeUndefined()
  })
})

describe('handles', () => {
  const env = {
    PERMAPRESS_API_URL: 'https://api.example.test',
    SEED_GATEWAY_READ_URL: 'https://api.example.test/api/seed-gateway',
  }

  test('a site that is not permapress.xyz has no API to ask', () => {
    expect(handleApiOrigin(env, false)).toBeNull()
    expect(handleApiOrigin({ SEED_GATEWAY_READ_URL: env.SEED_GATEWAY_READ_URL }, false)).toBeNull()
  })

  test('nor does an encoded @ redirect there', () => {
    expect(handlePathForSegment('%40kaxline', false)).toBeNull()
  })
})

test('no page takes its address from anywhere but the settings', () => {
  const src = join(import.meta.dir, '..')
  const found = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(astro|tsx?|mjs)$/.test(file) && !file.endsWith('siteConfig.test.ts'))
    .filter((file) =>
      /Astro\.site|context\.site|DEFAULT_PUBLIC_HOST/.test(readFileSync(join(src, file), 'utf8')),
    )
  expect(found).toEqual([])
})
