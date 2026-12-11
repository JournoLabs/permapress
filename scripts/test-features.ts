/**
 * features.json is well formed, builds resolve their environment, and a flag that needs the API
 * shows only once its capabilities are listed (0291).
 * Run: bun scripts/test-features.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import features from '../features.json'
import { capabilityNames } from '../packages/app/src/helpers/apiCapabilities'
import {
  type Flag,
  capabilitiesMet,
  featureFileProblems,
  featurePending,
  featureVisible,
  flagOn,
  flagsOnEverywhere,
  resolvePermapressEnv,
  testersOn,
} from '../packages/app/src/helpers/features'

// The file itself.
assert.deepEqual(featureFileProblems(features), [])
for (const name of flagsOnEverywhere(features as Record<string, Flag>)) {
  console.warn(`${name} is on everywhere: remove the flag and its checks (0291).`)
}

// The checker catches what it should.
assert.deepEqual(featureFileProblems({}), [])
assert.deepEqual(featureFileProblems([]), ['not an object'])
assert.deepEqual(featureFileProblems({ x: [] }), ['x: not an object'])
assert.deepEqual(featureFileProblems({ Bad_Name: { on: ['staging'] } }), [
  "Bad_Name: name isn't kebab-case",
])
assert.deepEqual(featureFileProblems({ x: { on: [] } }), ['x: `on` must list environments'])
assert.deepEqual(featureFileProblems({ x: { on: ['qa'] } }), ['x: unknown environment "qa"'])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], api: 'auth' } }), [
  'x: `api` must be a list of capability names',
])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], decision: '291' } }), [
  'x: `decision` must be a record number like "0291"',
])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], owner: 'me' } }), [
  'x: unknown key owner',
])
// Testers (0305): environments where a flag is on only for the wallets the API lists.
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], testers: ['production'] } }), [])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], testers: ['staging'] } }), [
  'x: staging is in both `on` and `testers`',
])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], testers: ['qa'] } }), [
  'x: unknown environment "qa"',
])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], testers: ['preview'] } }), [
  'x: `testers` can hold preview only if `on` does',
])
assert.deepEqual(featureFileProblems({ x: { on: ['staging'], testers: 'production' } }), [
  'x: `testers` must list environments',
])
const forTesters: Flag = { on: ['staging'], testers: ['production'] }
assert.equal(testersOn(forTesters, 'production'), true)
assert.equal(testersOn(forTesters, 'staging'), false)
assert.equal(testersOn({ on: ['staging'] }, 'production'), false)
assert.equal(flagOn(forTesters, 'production'), false)

assert.deepEqual(
  flagsOnEverywhere({
    done: { on: ['development', 'preview', 'staging', 'production'] },
    dark: { on: ['staging'] },
  }),
  ['done'],
)

// Environment: named wins; unknown names and unknown builds are production.
assert.equal(resolvePermapressEnv({ VITE_PERMAPRESS_ENV: 'staging', DEV: true }), 'staging')
assert.equal(
  resolvePermapressEnv({ VITE_PERMAPRESS_ENV: 'production', VITE_VERCEL_ENV: 'preview' }),
  'production',
)
assert.equal(resolvePermapressEnv({ VITE_PERMAPRESS_ENV: ' staging ' }), 'staging')
assert.equal(resolvePermapressEnv({ VITE_PERMAPRESS_ENV: 'qa', DEV: true }), 'production')
assert.equal(resolvePermapressEnv({ DEV: true }), 'development')
assert.equal(resolvePermapressEnv({ VITE_VERCEL_ENV: 'preview' }), 'preview')
assert.equal(resolvePermapressEnv({ VITE_VERCEL_ENV: 'production' }), 'production')
assert.equal(resolvePermapressEnv({}), 'production')

// A dark flag: testers see it, production doesn't.
const dark: Flag = { on: ['development', 'preview', 'staging'] }
assert.equal(flagOn(dark, 'staging'), true)
assert.equal(flagOn(dark, 'preview'), true)
assert.equal(flagOn(dark, 'production'), false)

// Capabilities (0171): a flag without `api` needs none; one with `api` needs every name listed,
// and stays hidden until the API has answered.
const needsApi: Flag = { on: ['staging'], api: ['stand-ins', 'auth'] }
assert.equal(capabilitiesMet(dark, null), true)
assert.equal(capabilitiesMet(needsApi, null), false)
assert.equal(capabilitiesMet(needsApi, new Set(['auth'])), false)
assert.equal(capabilitiesMet(needsApi, new Set(['auth', 'stand-ins', 'beta'])), true)

// useFeature (0305): on for everyone where `on` lists the build; where `testers` does, only once
// `/api/auth/features` names it, and capabilities still apply.
const handlesFlag: Flag = { on: ['staging'], testers: ['production'], api: ['handles'] }
const caps = new Set(['handles'])
assert.equal(featureVisible('x', handlesFlag, 'staging', caps, null), true)
assert.equal(featureVisible('x', handlesFlag, 'production', caps, null), false)
assert.equal(featureVisible('x', handlesFlag, 'production', caps, new Set(['x'])), true)
assert.equal(featureVisible('x', handlesFlag, 'production', new Set(), new Set(['x'])), false)
assert.equal(featureVisible('x', handlesFlag, 'production', caps, new Set(['other'])), false)
assert.equal(featureVisible('x', handlesFlag, 'development', caps, new Set(['x'])), false)

// Pending: an answer the feature waits on hasn't come. Signed out, a tester-only feature waits on
// nothing: it is off.
assert.equal(featurePending(handlesFlag, 'staging', null, null, false), true)
assert.equal(featurePending(handlesFlag, 'staging', caps, null, false), false)
assert.equal(featurePending(handlesFlag, 'production', caps, null, false), false)
assert.equal(featurePending(handlesFlag, 'production', caps, null, true), true)
assert.equal(featurePending(handlesFlag, 'production', null, new Set(), true), true)
assert.equal(featurePending(handlesFlag, 'production', caps, new Set(), true), false)
assert.equal(featurePending(handlesFlag, 'development', null, null, true), false)

// Reading `/api/version`'s body: only string names count; anything else is no capabilities.
assert.deepEqual([...capabilityNames({ capabilities: ['auth', 3, 'beta'] })], ['auth', 'beta'])
assert.equal(capabilityNames({ capabilities: 'auth' }).size, 0)
assert.equal(capabilityNames({}).size, 0)
assert.equal(capabilityNames(null).size, 0)

console.log('test-features: ok')
