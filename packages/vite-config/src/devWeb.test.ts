// `bun run dev:web` starts the Reader and the app from one environment, in which the shell wins
// over `.env`. The children used to get `.env` over the shell, so `CHAIN=twin` with a `CHAIN` in
// `.env` gave the Reader the twin and the app another chain.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { devWebEnvs } from './devWeb.ts'
import { loadWorkspaceEnv } from './env.ts'
import { isTwinRequested } from './twin.ts'

const NAMES = ['CHAIN', 'SEED_TWIN_JSON', 'PERMAPRESS_API_ORIGIN', 'VITE_PUBLIC_HOST', 'TEST_ONLY_DOTENV'] as const
const saved = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]))
let root = ''

const twin = {
  chainId: 31337,
  rpcUrl: 'http://localhost:8545',
  bundlerUrl: 'http://localhost:4337',
  easGraphqlUrl: 'http://localhost:4000/graphql',
  contracts: { eas: '0xe', schemaRegistry: '0x5', managedAccountFactory: '0xf', seedProtocolExecutor: '0xc' },
}
const ports = { appPort: 5174, publicPort: 5173, appHost: 'app.local.permapress.xyz', siteOrigin: 'https://local.permapress.xyz:5173' }
const envs = () => devWebEnvs(loadWorkspaceEnv(root), { workspaceRoot: root, ...ports })

beforeEach(() => {
  for (const name of NAMES) delete process.env[name]
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-web-'))
  fs.writeFileSync(path.join(root, 'twin.json'), JSON.stringify(twin))
})
afterEach(() => {
  for (const name of NAMES) {
    if (saved[name] === undefined) delete process.env[name]
    else process.env[name] = saved[name]
  }
  fs.rmSync(root, { recursive: true, force: true })
})

test('the shell wins over .env for both children', () => {
  fs.writeFileSync(path.join(root, '.env'), 'PERMAPRESS_API_ORIGIN=http://dotenv.example.com\nVITE_PUBLIC_HOST=https://dotenv.example.com\nTEST_ONLY_DOTENV="kept"\n')
  process.env.PERMAPRESS_API_ORIGIN = ' http://shell.example.com/ '
  process.env.VITE_PUBLIC_HOST = 'https://shell.example.com'
  const { reader, app, apiOrigin } = envs()
  expect(apiOrigin).toBe('http://shell.example.com')
  expect(app.PERMAPRESS_API_ORIGIN).toBe('http://shell.example.com')
  expect(app.VITE_PUBLIC_HOST).toBe('https://shell.example.com')
  expect(reader.VITE_PUBLIC_HOST).toBe('https://shell.example.com')
  expect([reader.TEST_ONLY_DOTENV, app.TEST_ONLY_DOTENV]).toEqual(['kept', 'kept'])
})

test('CHAIN=twin in the shell puts the Reader and the app on the twin whatever .env says', () => {
  fs.writeFileSync(path.join(root, '.env'), 'CHAIN=op-sepolia\n')
  process.env.CHAIN = 'twin'
  process.env.SEED_TWIN_JSON = path.join(root, 'twin.json')
  const { reader, app } = envs()
  expect(reader.PUBLIC_CHAIN).toBe('twin')
  expect(reader.PUBLIC_CHAIN_ID).toBe('31337')
  // The app's twin plugin decides by these two.
  expect(isTwinRequested(app)).toBe(true)
  expect(app.SEED_TWIN_JSON).toBe(reader.SEED_TWIN_JSON!)
})

test('without the twin neither child is given its chain', () => {
  fs.writeFileSync(path.join(root, '.env'), 'CHAIN=twin\n')
  process.env.CHAIN = 'op-sepolia'
  const { reader, app } = envs()
  expect(reader.PUBLIC_CHAIN_ID).toBeUndefined()
  expect(isTwinRequested(app)).toBe(false)
})

test('the Reader never writes the Astro settings file another dev server in the clone watches', () => {
  expect(envs().reader.ASTRO_DISABLE_UPDATE_CHECK).toBe('true')
  const { scripts } = JSON.parse(fs.readFileSync(path.join(import.meta.dir, '../../../apps/reader/package.json'), 'utf8'))
  expect(scripts.dev).toContain('ASTRO_DISABLE_UPDATE_CHECK=true')
})
