/**
 * Unit tests for the release gate's lockfile readers (decisions 0171, 0172).
 * Run: node scripts/test-release-gate.mjs  (from repo root, after installing scripts/release-gate)
 */
import assert from 'node:assert/strict'
import { readNpmSeedPins, readSeedPins } from './release-gate/index.mjs'

const INTEGRITY = 'sha512-abc'

// npm: a dependency nested under a Seed package isn't a Seed pin.
{
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { name: 'feed-publish' },
      'node_modules/@seedprotocol/eas': { version: '0.7.9', integrity: INTEGRITY },
      'node_modules/@seedprotocol/eas/node_modules/undici': { version: '7.30.1', integrity: 'sha512-undici' },
      'node_modules/undici': { version: '6.21.0', integrity: 'sha512-undici6' },
    },
  })
  assert.deepEqual(readNpmSeedPins(lock), [{ name: '@seedprotocol/eas', version: '0.7.9', integrity: INTEGRITY }])
}

// npm: a Seed package nested under another package is still a Seed pin.
{
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      'node_modules/@seedprotocol/sdk': { version: '0.7.9', integrity: INTEGRITY },
      'node_modules/some-lib/node_modules/@seedprotocol/sdk': { version: '0.7.8', integrity: 'sha512-old' },
    },
  })
  assert.deepEqual(
    readNpmSeedPins(lock).map((p) => `${p.name}@${p.version}`).sort(),
    ['@seedprotocol/sdk@0.7.8', '@seedprotocol/sdk@0.7.9'],
  )
}

// npm: links and local tarballs keep their path as the version.
{
  const lock = JSON.stringify({
    lockfileVersion: 3,
    packages: {
      'node_modules/@seedprotocol/query': { link: true, resolved: '../seed-protocol-sdk/packages/query' },
      'node_modules/@seedprotocol/react': { version: '0.7.9', resolved: 'file:seed-react-0.7.9.tgz' },
    },
  })
  assert.deepEqual(readNpmSeedPins(lock), [
    { name: '@seedprotocol/query', version: 'link:../seed-protocol-sdk/packages/query', integrity: null },
    { name: '@seedprotocol/react', version: 'file:seed-react-0.7.9.tgz', integrity: null },
  ])
}

// bun: a dependency nested under a Seed package isn't a Seed pin.
{
  const lock = `{
  "lockfileVersion": 1,
  "packages": {
    "@seedprotocol/eas": ["@seedprotocol/eas@0.7.9", "", { "dependencies": { "undici": "7.30.1" } }, "${INTEGRITY}"],
    "@seedprotocol/eas/undici": ["undici@7.30.1", "", {}, "sha512-undici"],
  },
}`
  assert.deepEqual(readSeedPins(lock), [{ name: '@seedprotocol/eas', version: '0.7.9', integrity: INTEGRITY }])
}

console.log('release-gate: all tests passed')
