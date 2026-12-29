// The wallet a session publishes with. Seed attests straight to EAS only for an `eoa`, so a smart
// account or a ManagedAccount's publish must never be called one.
import { expect, test } from 'bun:test'
import type { Account, Wallet } from 'thirdweb/wallets'
import { toPublishWallet } from './walletAdminAccount'

const ADA = '0xAda0000000000000000000000000000000000001'
const ADMIN = '0xAd31400000000000000000000000000000000002'
const MANAGED = '0x5eed000000000000000000000000000000000003'

const account = (address: string) => ({ address }) as Account
const wallet = (admin?: string) =>
  ({ getAccount: () => account(ADA), getAdminAccount: () => (admin ? account(admin) : undefined) }) as unknown as Wallet
const kind = (input: { admin?: string; publisherAddress?: string | null }) =>
  toPublishWallet({ account: account(ADA), wallet: wallet(input.admin), publisherAddress: input.publisherAddress }).kind

test('a plain account is an eoa', () => {
  expect(kind({})).toBe('eoa')
  expect(kind({ publisherAddress: null })).toBe('eoa')
  expect(toPublishWallet({ account: account(ADA) }).kind).toBe('eoa')
})

test('its own address as admin or publisher, in any case, is still an eoa', () => {
  expect(kind({ admin: ADA.toLowerCase(), publisherAddress: ADA.toUpperCase().replace('0X', '0x') })).toBe('eoa')
})

test('a separate admin makes it smart', () => {
  expect(kind({ admin: ADMIN })).toBe('smart')
})

test('publishing for another address makes it smart', () => {
  expect(kind({ publisherAddress: MANAGED })).toBe('smart')
})
