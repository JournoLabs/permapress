// seed-sdk:check: every @seedprotocol package at one version (AGENTS.md, the Seed SDK section).
import { expect, test } from 'bun:test'
import { readSeedPins } from './release-gate/lockPins.mjs'
import { lockMismatches, specMismatches } from './seed-sdk-local.mjs'

const dep = (file: string, pkg: string, value: string) => ({ file, pkg, value })

test.each([
  {
    name: 'one version everywhere',
    deps: [
      dep('package.json', '@seedprotocol/sdk', '0.8.4'),
      dep('apps/reader/package.json', '@seedprotocol/query', '0.8.4'),
      dep('apps/desktop/package.json', '@seedprotocol/gateway-hyper', '0.8.4'),
    ],
    mixed: [],
  },
  {
    name: 'links beside one version',
    deps: [
      dep('package.json', '@seedprotocol/sdk', 'link:@seedprotocol/sdk'),
      dep('apps/reader/package.json', '@seedprotocol/query', '0.8.4'),
    ],
    mixed: [],
  },
  {
    name: 'a hand-edited pin in apps/reader',
    deps: [
      dep('package.json', '@seedprotocol/eas', '0.8.4'),
      dep('apps/reader/package.json', '@seedprotocol/eas', '0.8.3'),
    ],
    mixed: ['0.8.3', '0.8.4'],
  },
  {
    name: 'a range beside an exact pin',
    deps: [
      dep('package.json', '@seedprotocol/sdk', '0.8.4'),
      dep('package.json', '@seedprotocol/react', '^0.8.4'),
    ],
    mixed: ['0.8.4', '^0.8.4'],
  },
])('specs: $name', ({ deps, mixed }) => {
  expect([...specMismatches(deps).keys()].sort()).toEqual([...mixed])
})

const INTEGRITY = 'sha512-AAAA'
const lock = (packages: Record<string, string>) =>
  `{\n  "lockfileVersion": 1,\n  "packages": {\n${Object.entries(packages)
    .map(([key, spec]) => `    "${key}": ["${spec}", "", {}, "${INTEGRITY}"],\n`)
    .join('')}  }\n}\n`

test.each([
  {
    name: 'each package once',
    packages: { '@seedprotocol/eas': '@seedprotocol/eas@0.8.4', '@seedprotocol/sdk': '@seedprotocol/sdk@0.8.4' },
    mixed: {},
  },
  {
    name: 'a nested copy at another version',
    packages: {
      '@seedprotocol/eas': '@seedprotocol/eas@0.8.4',
      '@seedprotocol/query/@seedprotocol/eas': '@seedprotocol/eas@0.8.3',
      '@seedprotocol/sdk': '@seedprotocol/sdk@0.8.4',
    },
    mixed: { '@seedprotocol/eas': ['0.8.3', '0.8.4'] },
  },
  {
    name: 'a nested copy at the same version',
    packages: {
      '@seedprotocol/eas': '@seedprotocol/eas@0.8.4',
      '@seedprotocol/query/@seedprotocol/eas': '@seedprotocol/eas@0.8.4',
    },
    mixed: {},
  },
  {
    name: 'a link beside a version',
    packages: {
      '@seedprotocol/eas': '@seedprotocol/eas@link:@seedprotocol/eas',
      '@seedprotocol/query/@seedprotocol/eas': '@seedprotocol/eas@0.8.4',
    },
    mixed: {},
  },
])('bun.lock: $name', ({ packages, mixed }) => {
  expect(Object.fromEntries(lockMismatches(readSeedPins(lock(packages))))).toEqual(mixed)
})
