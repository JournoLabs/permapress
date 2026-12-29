// The Ask's key: off the URL before anything records the page, and kept for the contributor's return.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { Hex } from 'viem'

const UID = `0x${'ab'.repeat(32)}`
const KEY: Hex = `0x${'17'.repeat(32)}`

function open(url: string): JSDOM {
  const dom = new JSDOM('<!doctype html>', { url })
  Object.assign(globalThis, { window: dom.window, localStorage: dom.window.localStorage })
  return dom
}

/** The module as a fresh page load sees it: nothing in memory. */
let load = 0
const fresh = () => import(`./claimKeys.ts?load=${++load}`) as Promise<typeof import('./claimKeys')>

let dom: JSDOM
beforeEach(() => {
  dom = open(`https://app.example.com/claim/${UID}?from=mail#${KEY}`)
})
afterEach(() => dom.window.close())

test('the key leaves the URL and survives a reload', async () => {
  const keys = await fresh()
  keys.captureClaimKey()
  expect(dom.window.location.hash).toBe('')
  expect(dom.window.location.href).toBe(`https://app.example.com/claim/${UID}?from=mail`)
  expect(keys.claimKeyFor(UID)).toBe(KEY)
  const reloaded = await fresh()
  reloaded.captureClaimKey()
  expect(reloaded.claimKeyFor(UID)).toBe(KEY)
  expect(reloaded.claimKeyFor(UID.toUpperCase().replace('0X', '0x'))).toBe(KEY)
  expect(reloaded.claimKeyFor(`0x${'cd'.repeat(32)}`)).toBeNull()
  reloaded.forgetClaimKey(UID)
  expect(reloaded.claimKeyFor(UID)).toBeNull()
  expect((await fresh()).claimKeyFor(UID)).toBeNull()
})

test('with storage refused the key lasts for the tab', async () => {
  const refuse = () => {
    throw new Error('SecurityError')
  }
  Object.assign(globalThis, { localStorage: { setItem: refuse, getItem: refuse, removeItem: refuse } })
  const keys = await fresh()
  keys.captureClaimKey()
  expect(dom.window.location.hash).toBe('')
  expect(keys.claimKeyFor(UID)).toBe(KEY)
  keys.forgetClaimKey(UID)
  expect(keys.claimKeyFor(UID)).toBeNull()
})

test('a full stop after the link is not part of the key, and a cut-off key still leaves the URL', async () => {
  open(`https://app.example.com/claim/${UID}#${KEY}.`)
  const keys = await fresh()
  keys.captureClaimKey()
  expect(keys.claimKeyFor(UID)).toBe(KEY)
  expect(window.location.hash).toBe('')
  keys.forgetClaimKey(UID)
  open(`https://app.example.com/claim/${UID}#${KEY.slice(0, 40)}`)
  keys.captureClaimKey()
  expect(keys.claimKeyFor(UID)).toBeNull()
  expect(window.location.hash).toBe('')
})

test('a full link pasted over a cut-off one in the same tab is taken too, before anyone else sees it', async () => {
  dom = open(`https://app.example.com/claim/${UID}`)
  const keys = await fresh()
  keys.watchClaimKeys()
  const seen: string[] = []
  dom.window.addEventListener('popstate', () => seen.push(dom.window.location.href), { capture: true })
  dom.window.addEventListener('hashchange', (e) => seen.push(e.newURL), { capture: true })
  const taken = new Promise<void>((done) => keys.onClaimKey(done))
  dom.window.location.hash = KEY
  await taken
  await new Promise((done) => setTimeout(done, 20))
  expect(keys.claimKeyFor(UID)).toBe(KEY)
  expect(dom.window.location.href).toBe(`https://app.example.com/claim/${UID}`)
  expect(seen.join()).not.toContain(KEY.slice(2))
  // Other fragments still reach the page.
  dom.window.location.hash = 'support=token'
  await new Promise((done) => setTimeout(done, 20))
  expect(seen.at(-1)).toEndWith('#support=token')
})

test('other hashes are left alone', async () => {
  const keys = await fresh()
  for (const url of [
    `https://app.example.com/claim/${UID}#support=token`,
    'https://app.example.com/#/posts',
    `https://app.example.com/posts#${KEY}`,
  ]) {
    open(url)
    keys.captureClaimKey()
    expect(window.location.href).toBe(url)
  }
})

test('the link is on the web app', async () => {
  const keys = await fresh()
  expect(keys.claimLink(UID, KEY)).toBe(`https://app.example.com/claim/${UID}#${KEY}`)
})

test('desktop links to the web app', async () => {
  const keys = await fresh()
  open('http://localhost:5173/')
  Object.assign(window, { desktop: {} })
  expect(keys.claimLink(UID, KEY)).toBe(`https://app.permapress.xyz/claim/${UID}#${KEY}`)
  Object.assign(window, { ENV: { BILLING_API_BASE_URL: 'https://staging.example.com/' } })
  expect(keys.claimLink(UID, KEY)).toBe(`https://staging.example.com/claim/${UID}#${KEY}`)
})

test('main takes the key before LogRocket starts', () => {
  const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8')
  const capture = main.indexOf('\ncaptureClaimKey()')
  expect(capture).toBeGreaterThan(0)
  expect(capture).toBeLessThan(main.indexOf('\nvoid initLogRocket()'))
  expect(main.indexOf('\nwatchClaimKeys()')).toBeGreaterThan(capture)
  expect(main.indexOf('\nwatchClaimKeys()')).toBeLessThan(main.indexOf('\nvoid initLogRocket()'))
})
