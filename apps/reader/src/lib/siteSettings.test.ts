import { describe, expect, test } from 'bun:test'
import { ownServerProblems, PERMAPRESS_SITE, readSiteSettings, SiteSettingsError } from '../../site-settings.mjs'

const ONE = `0x${'6d3f9a21'.repeat(8)}`
const TWO = `0x${'ab12cd34'.repeat(8)}`

const network = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network' }
const titles = { SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: ONE }

function problems(env: Record<string, string | undefined>): string[] {
  try {
    readSiteSettings(env)
  } catch (error) {
    if (!(error instanceof SiteSettingsError)) throw error
    return error.problems
  }
  throw new Error('the settings were accepted')
}

/** The one problem the settings have. */
function problem(env: Record<string, string | undefined>): string {
  const found = problems(env)
  expect(found).toHaveLength(1)
  return found[0]!
}

describe('readSiteSettings', () => {
  test('reads a site that lists one title', () => {
    expect(readSiteSettings(titles)).toEqual({
      address: 'words.example.org',
      origin: 'https://words.example.org',
      name: 'words.example.org',
      scope: 'titles',
      titles: [ONE],
      hidden: new Set(),
      indexed: new Set(),
      index: false,
      credit: true,
      permapress: false,
    })
  })

  test('reads the name, the credit and the hidden records', () => {
    const settings = readSiteSettings({
      ...network,
      SITE_NAME: ' Example Words ',
      SITE_CREDIT: 'off',
      SITE_HIDDEN: TWO.toUpperCase().replace('0X', '0x'),
    })
    expect(settings.name).toBe('Example Words')
    expect(settings.credit).toBe(false)
    expect(settings.hidden).toEqual(new Set([TWO]))
    expect(settings.titles).toEqual([])
  })

  test('lowercases the address', () => {
    const settings = readSiteSettings({ ...network, SITE_ADDRESS: 'Words.Example.ORG' })
    expect(settings.address).toBe('words.example.org')
    expect(settings.origin).toBe('https://words.example.org')
  })

  test('counts an empty value as unset', () => {
    const settings = readSiteSettings({
      ...network,
      SITE_PERMAPRESS: '',
      SITE_NAME: '',
      SITE_TITLES: '',
      SITE_HIDDEN: '',
      SITE_INDEX: '',
      SITE_CREDIT: '',
    })
    expect(settings.name).toBe('words.example.org')
    expect(settings.titles).toEqual([])
    expect(settings.credit).toBe(true)
  })

  test('takes IDs with capitals, spaces and a trailing comma, in order', () => {
    const pasted = ` 0X${TWO.slice(2).toUpperCase()} , ${ONE},`
    expect(readSiteSettings({ ...titles, SITE_TITLES: pasted }).titles).toEqual([TWO, ONE])
  })

  test('lists an ID given twice once', () => {
    expect(readSiteSettings({ ...titles, SITE_TITLES: `${ONE},${ONE}` }).titles).toEqual([ONE])
  })

  test('asks for a scope', () => {
    const found = problem({ SITE_ADDRESS: 'words.example.org' })
    expect(found).toContain('SITE_SCOPE')
    expect(found).toContain('network')
    expect(found).toContain('titles')
  })

  test('names both scopes when the scope is neither', () => {
    const found = problem({ ...network, SITE_SCOPE: 'all' })
    expect(found).toContain('"all"')
    expect(found).toContain('network')
    expect(found).toContain('titles')
  })

  test('needs titles to list', () => {
    for (const SITE_TITLES of [undefined, '', ' , ']) {
      expect(problem({ ...titles, SITE_TITLES })).toContain('SITE_TITLES')
    }
  })

  test('refuses a shortened ID and says where the full one is', () => {
    const found = problem({ ...titles, SITE_TITLES: '6d3f9a21' })
    expect(found).toContain('SITE_TITLES')
    expect(found).toContain('"6d3f9a21"')
    expect(found).toContain('Copy ID')
    expect(problem({ ...network, SITE_HIDDEN: '0x6d3f9a21' })).toContain('SITE_HIDDEN')
  })

  test('refuses titles on a network site', () => {
    const found = problem({ ...network, SITE_TITLES: ONE })
    expect(found).toContain('SITE_TITLES')
    expect(found).toContain('SITE_SCOPE=titles')
  })

  test('refuses an ID that is both listed and hidden', () => {
    const found = problem({ ...titles, SITE_HIDDEN: ONE })
    expect(found).toContain(ONE)
    expect(found).toContain('SITE_HIDDEN')
  })

  test.each([
    undefined,
    'https://x.org',
    'x.org/blog',
    'x.org:8080',
    'x',
    'words example.org',
    '-x.org',
    'x..org',
    'x.org.',
    '192.0.2.1',
  ])('refuses the address %p', (SITE_ADDRESS) => {
    const found = problem({ ...network, SITE_ADDRESS })
    expect(found).toContain('SITE_ADDRESS')
    expect(found).toContain('words.example.org')
  })

  test('accepts localhost, for trying it out', () => {
    expect(readSiteSettings({ ...network, SITE_ADDRESS: 'localhost' }).address).toBe('localhost')
  })

  test('lets a network site ask to be indexed', () => {
    for (const [SITE_INDEX, index] of [['on', true], ['off', false], ['', false]] as const) {
      expect(readSiteSettings({ ...network, SITE_INDEX })).toMatchObject({ index, indexed: new Set() })
    }
  })

  test('takes the titles a network site asks to have indexed', () => {
    expect(readSiteSettings({ ...network, SITE_INDEX: ONE })).toMatchObject({ index: false, indexed: new Set([ONE]) })
    const pasted = ` 0X${TWO.slice(2).toUpperCase()} , ${ONE},`
    expect(readSiteSettings({ ...network, SITE_INDEX: pasted }).indexed).toEqual(new Set([TWO, ONE]))
  })

  test.each(['yes', '6d3f9a21', `on,${ONE}`, `${ONE},6d3f9a21`])('refuses SITE_INDEX=%s', (SITE_INDEX) => {
    expect(problem({ ...network, SITE_INDEX })).toBe(
      `SITE_INDEX is "${SITE_INDEX}". Write on, off, or the full record IDs of the titles to index, with commas between them.`,
    )
  })

  test('refuses a title that is both indexed and hidden', () => {
    expect(problem({ ...network, SITE_INDEX: `${TWO},${ONE}`, SITE_HIDDEN: ONE })).toBe(
      `${ONE} is in both SITE_INDEX and SITE_HIDDEN. Remove it from one of them.`,
    )
  })

  test('refuses SITE_INDEX on a site that lists titles', () => {
    for (const SITE_INDEX of ['on', 'off', ONE]) {
      expect(problem({ ...titles, SITE_INDEX })).toContain('SITE_INDEX')
    }
  })

  test('takes on or off for SITE_CREDIT', () => {
    const found = problem({ ...network, SITE_CREDIT: 'no' })
    expect(found).toContain('SITE_CREDIT')
    expect(found).toContain('on or off')
  })

  test('lists every problem at once', () => {
    const found = problems({})
    expect(found).toHaveLength(2)
    expect(found.join('\n')).toContain('SITE_ADDRESS')
    expect(found.join('\n')).toContain('SITE_SCOPE')
    expect(() => readSiteSettings({})).toThrow('SITE_SCOPE')
  })

  test('reads permapress.xyz from one setting', () => {
    expect(readSiteSettings({ SITE_PERMAPRESS: 'on' })).toEqual(PERMAPRESS_SITE)
    expect(
      readSiteSettings({ SITE_PERMAPRESS: 'on', SITE_PROFILE_TOKEN: 'token', SITE_NAME: '' }),
    ).toEqual(PERMAPRESS_SITE)
    expect(PERMAPRESS_SITE).toEqual({
      address: 'permapress.xyz',
      origin: 'https://permapress.xyz',
      name: 'PermaPress',
      scope: 'network',
      titles: [],
      hidden: new Set(),
      indexed: new Set(),
      index: true,
      credit: false,
      permapress: true,
    })
  })

  test('accepts no other setting beside SITE_PERMAPRESS=on', () => {
    const found = problems({ SITE_PERMAPRESS: 'on', SITE_NAME: 'x', SITE_SCOPE: 'network' })
    expect(found).toHaveLength(2)
    expect(found[0]).toContain('SITE_NAME')
    expect(found[1]).toContain('SITE_SCOPE')
  })

  test('takes on or off for SITE_PERMAPRESS, and off counts as unset', () => {
    expect(readSiteSettings({ ...network, SITE_PERMAPRESS: 'off' }).permapress).toBe(false)
    const found = problem({ ...network, SITE_PERMAPRESS: 'yes' })
    expect(found).toContain('SITE_PERMAPRESS')
    expect(found).toContain('on or off')
  })
})

describe('ownServerProblems', () => {
  const unknown = (name: string) =>
    `${name} is not a setting. The settings are SITE_ADDRESS, SITE_SCOPE, SITE_TITLES, SITE_HIDDEN, ` +
    'SITE_NAME, SITE_INDEX, SITE_CREDIT and SITE_BRANDING_DIR.'
  const ours = 'SITE_PERMAPRESS is for permapress.xyz itself. Remove it.'

  test('accepts good settings, the branding folder and the profile token', () => {
    const env = { ...titles, SITE_BRANDING_DIR: '/branding', SITE_PROFILE_TOKEN: 'secret', PATH: '/bin' }
    expect(ownServerProblems(env)).toEqual([])
  })

  test('has every problem readSiteSettings has', () => {
    const env = { ...network, SITE_SCOPE: 'all', SITE_CREDIT: 'no' }
    expect(ownServerProblems(env)).toEqual(problems(env))
  })

  test.each([`${ONE}`, ''])('names a misspelled setting set to "%s"', (value) => {
    expect(ownServerProblems({ ...titles, SITE_HIDEN: value })).toEqual([unknown('SITE_HIDEN')])
  })

  test.each(['on', 'off', 'yes'])('refuses SITE_PERMAPRESS=%s and says nothing else of it', (value) => {
    expect(ownServerProblems({ ...titles, SITE_PERMAPRESS: value })).toEqual([ours])
  })

  test('takes a blank SITE_PERMAPRESS as unset', () => {
    expect(ownServerProblems({ ...titles, SITE_PERMAPRESS: ' ' })).toEqual([])
  })

  test('reports the other problems beside SITE_PERMAPRESS and an unknown name', () => {
    const env = { ...network, SITE_SCOPE: 'all', SITE_HIDEN: ONE, SITE_PERMAPRESS: 'on' }
    expect(ownServerProblems(env)).toEqual([...problems({ ...network, SITE_SCOPE: 'all' }), unknown('SITE_HIDEN'), ours])
  })
})
