import { expect, test } from 'bun:test'
import { resolveChainProfile } from '@permapress/imprint'
import { optimismSepolia } from 'thirdweb/chains'
import { getAppChain, toThirdwebChain } from './appChain'

const profile = (vars: Record<string, string>) => resolveChainProfile((key) => vars[key])

test('the default profile is Thirdweb’s own OP Sepolia', () => {
  expect(toThirdwebChain(profile({}))).toBe(optimismSepolia)
  expect(getAppChain()).toBe(optimismSepolia)
})

test('a profile with its own RPC keeps the chain and uses that RPC', () => {
  const chain = toThirdwebChain(profile({ CHAIN_RPC_URL: 'https://rpc.example.com/op' }))
  expect(chain).toMatchObject({ id: optimismSepolia.id, rpc: 'https://rpc.example.com/op', testnet: true })
})
