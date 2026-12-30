/**
 * A site's settings: its address and name, what it shows, and whether it is permapress.xyz itself.
 * Plain JS with no dependencies, because Node loads it outside the bundle. It reads only the
 * object it is given.
 */

/** @type {import('./site-settings.d.mts').SiteSettings} */
export const PERMAPRESS_SITE = Object.freeze({
  address: 'permapress.xyz',
  origin: 'https://permapress.xyz',
  name: 'PermaPress',
  scope: 'network',
  titles: Object.freeze([]),
  hidden: new Set(),
  indexed: new Set(),
  index: true,
  credit: false,
  permapress: true,
})

export class SiteSettingsError extends Error {
  /** @param {string[]} problems */
  constructor(problems) {
    super(problems.join('\n'))
    this.name = 'SiteSettingsError'
    this.problems = problems
  }
}

/** The one setting allowed beside `SITE_PERMAPRESS=on`: a secret, which is no part of the above. */
const BESIDE_PERMAPRESS = ['SITE_PERMAPRESS', 'SITE_PROFILE_TOKEN']

const RECORD_ID = /^0x[0-9a-f]{64}$/i

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/

/** A name with a dot in it, or `localhost`. An IP address is not one. */
function isHostName(address) {
  if (address === 'localhost') return true
  const labels = address.split('.')
  return (
    address.length <= 253 &&
    labels.length > 1 &&
    labels.every((label) => LABEL.test(label)) &&
    /[a-z]/.test(labels[labels.length - 1])
  )
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {import('./site-settings.d.mts').SiteSettings}
 * @throws {SiteSettingsError} with every problem found
 */
export function readSiteSettings(env) {
  const problems = []
  // Compose passes an unset variable as an empty string.
  const value = (setting) => env[setting]?.trim() || undefined

  const onOrOff = (setting, unset) => {
    const given = value(setting)
    if (given === undefined) return unset
    if (given !== 'on' && given !== 'off') {
      problems.push(`${setting} is "${given}". Write on or off, or leave it out.`)
    }
    return given === 'on'
  }

  const recordIds = (setting) => {
    const ids = new Set()
    for (const item of (value(setting) ?? '').split(',')) {
      const given = item.trim()
      if (!given) continue
      if (RECORD_ID.test(given)) ids.add(given.toLowerCase())
      else {
        problems.push(
          `${setting} has "${given}", which is not a full record ID. Write 0x and 64 hex digits, ` +
            'with commas between IDs. Copy ID in the app gives the full one.',
        )
      }
    }
    return [...ids]
  }

  if (onOrOff('SITE_PERMAPRESS', false)) {
    for (const setting of Object.keys(env)) {
      if (!setting.startsWith('SITE_') || BESIDE_PERMAPRESS.includes(setting)) continue
      if (value(setting) === undefined) continue
      problems.push(`${setting} can't be set with SITE_PERMAPRESS=on. Remove one of the two.`)
    }
    if (problems.length) throw new SiteSettingsError(problems)
    return PERMAPRESS_SITE
  }

  const address = value('SITE_ADDRESS')?.toLowerCase()
  if (address === undefined) {
    problems.push(
      "SITE_ADDRESS is not set. Write the site's host name, such as words.example.org.",
    )
  } else if (!isHostName(address)) {
    problems.push(
      `SITE_ADDRESS is "${value('SITE_ADDRESS')}". Write a host name such as words.example.org, ` +
        'with no https://, port or path.',
    )
  }

  const scope = value('SITE_SCOPE')
  if (scope !== 'network' && scope !== 'titles') {
    problems.push(
      `SITE_SCOPE ${scope === undefined ? 'is not set' : `is "${scope}"`}. Write network to show ` +
        'everything on the network, or titles to show only the titles in SITE_TITLES.',
    )
  }

  const titles = recordIds('SITE_TITLES')
  const hidden = new Set(recordIds('SITE_HIDDEN'))
  if (scope === 'titles') {
    // A value that holds only bad IDs has been reported already.
    if (!value('SITE_TITLES')?.split(',').some((item) => item.trim())) {
      problems.push(
        'SITE_TITLES is not set. With SITE_SCOPE=titles, write the full record ID of each title ' +
          'to show, with commas between them.',
      )
    }
    for (const id of titles.filter((title) => hidden.has(title))) {
      problems.push(`${id} is in both SITE_TITLES and SITE_HIDDEN. Remove it from one of them.`)
    }
  } else if (scope === 'network' && value('SITE_TITLES') !== undefined) {
    problems.push(
      'SITE_TITLES is only for SITE_SCOPE=titles. Remove it, or write SITE_SCOPE=titles.',
    )
  }

  const indexing = value('SITE_INDEX') ?? 'off'
  const index = indexing === 'on'
  const indexed = new Set()
  if (!index && indexing !== 'off') {
    const items = indexing.split(',').map((item) => item.trim()).filter(Boolean)
    if (!items.length || !items.every((item) => RECORD_ID.test(item))) {
      problems.push(
        `SITE_INDEX is "${indexing}". Write on, off, or the full record IDs of the titles to index, ` +
          'with commas between them.',
      )
    } else {
      for (const item of items) indexed.add(item.toLowerCase())
    }
  }
  for (const id of indexed) {
    if (scope === 'network' && hidden.has(id)) {
      problems.push(`${id} is in both SITE_INDEX and SITE_HIDDEN. Remove it from one of them.`)
    }
  }
  if (scope === 'titles' && value('SITE_INDEX') !== undefined) {
    problems.push(
      'SITE_INDEX is only for SITE_SCOPE=network. Remove it: with SITE_SCOPE=titles, search ' +
        "engines index title and post pages and not people's pages.",
    )
  }
  const credit = onOrOff('SITE_CREDIT', true)

  if (problems.length) throw new SiteSettingsError(problems)
  return {
    address,
    origin: `https://${address}`,
    name: value('SITE_NAME') ?? address,
    scope,
    titles,
    hidden,
    indexed,
    index,
    credit,
    permapress: false,
  }
}

/** What `readSiteSettings` reads. A build records these and no other variable. */
const SETTINGS = [
  'SITE_PERMAPRESS',
  'SITE_ADDRESS',
  'SITE_SCOPE',
  'SITE_TITLES',
  'SITE_HIDDEN',
  'SITE_NAME',
  'SITE_INDEX',
  'SITE_CREDIT',
]

/**
 * For `astro.config.mjs`. The built function is given no settings by the build's environment, so
 * a build reads them, fails if they are wrong, and records them in the bundle.
 *
 * @param {Record<string, string | undefined>} env
 */
export function siteSettingsBuild(env) {
  return {
    name: 'site-settings',
    hooks: {
      'astro:config:setup': ({ command, updateConfig }) => {
        if (command !== 'build') return
        readSiteSettings(env)
        const recorded = Object.fromEntries(
          SETTINGS.filter((setting) => env[setting]?.trim()).map((setting) => [setting, env[setting]]),
        )
        updateConfig({
          vite: { define: { 'import.meta.env.SITE_BUILD_ENV': JSON.stringify(recorded) } },
        })
      },
    },
  }
}

/** What an owner sets on a server of their own. Marked pure, so the Vercel build leaves it out. */
export const OWNER_SETTINGS = /* @__PURE__ */ SETTINGS.filter((setting) => setting !== 'SITE_PERMAPRESS').concat(
  'SITE_BRANDING_DIR',
)

/** Read by such a server too, and left out of the list an owner is shown. */
export const UNLISTED_SETTINGS = ['SITE_PROFILE_TOKEN']

/**
 * Why a server its owner runs (`server.mjs`) won't start with these settings: what
 * `readSiteSettings` finds, a `SITE_*` name nothing reads, and `SITE_PERMAPRESS`, since that
 * server doesn't have permapress.xyz's files.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} one sentence each, none when it may start
 */
export function ownServerProblems(env) {
  const { SITE_PERMAPRESS: permapress, ...rest } = env
  const problems = []
  try {
    readSiteSettings(rest)
  } catch (error) {
    if (!(error instanceof SiteSettingsError)) throw error
    problems.push(...error.problems)
  }
  const list = `${OWNER_SETTINGS.slice(0, -1).join(', ')} and ${OWNER_SETTINGS.at(-1)}`
  for (const name of Object.keys(rest)) {
    if (!name.startsWith('SITE_') || OWNER_SETTINGS.includes(name) || UNLISTED_SETTINGS.includes(name)) continue
    problems.push(`${name} is not a setting. The settings are ${list}.`)
  }
  if (permapress?.trim()) problems.push('SITE_PERMAPRESS is for permapress.xyz itself. Remove it.')
  return problems
}
