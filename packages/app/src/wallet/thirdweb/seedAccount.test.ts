// Each operation reaches Seed with what the app gave it, on the app's chain.
import { beforeEach, expect, mock, test } from 'bun:test'

const calls: unknown[][] = []
const answer =
  (name: string, value?: unknown) =>
  async (...args: unknown[]) => {
    calls.push([name, ...args])
    return value
  }
const managedAccount = { address: '0x5eed' }
const seed = await import('@seedprotocol/publish/thirdweb')
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...seed,
  getClient: () => 'client',
  getPublishThirdwebChain: () => 'publish chain',
  getManagedAccountWallet: () => ({ autoConnect: answer('autoConnect'), getAccount: () => managedAccount }),
  fromThirdwebAccount: (account: unknown, options: unknown) => ({ account, options }),
  getConnectedManagedAccountAddress: answer('getConnectedManagedAccountAddress', '0x5eed'),
  getSmartWalletAddressForAdmin: answer('getSmartWalletAddressForAdmin', '0x5eed'),
  isSmartWalletDeployed: answer('isSmartWalletDeployed', false),
  revokePublishAutomation: answer('revokePublishAutomation'),
  removeAutomationSessionKey: answer('removeAutomationSessionKey'),
}))
const publish = await import('@seedprotocol/publish')
mock.module('@seedprotocol/publish', () => ({
  ...publish,
  revokePublishAuthorization: answer('revokePublishAuthorization'),
}))
const { getAppChain } = await import('./appChain')
const account = await import('../seedAccount')

const KEY = { managedAddress: '0x5eed', sessionKeyAddress: '0xkey', authorizationUid: '0xuid' }

beforeEach(() => {
  calls.length = 0
})

test('the managed wallet connects on the publish chain and sends as a smart account', async () => {
  expect(await account.connectManagedWallet()).toEqual({
    account: managedAccount,
    options: { kind: 'smart' },
  } as never)
  expect(await account.managedAddress()).toBe('0x5eed')
  const connect = ['autoConnect', { client: 'client', chain: 'publish chain' }]
  expect(calls).toEqual([connect, connect])
})

test('the connected managed address is read on the app’s chain', async () => {
  expect(await account.connectedManagedAddress()).toBe('0x5eed')
  expect(calls).toEqual([['getConnectedManagedAccountAddress', getAppChain()]])
})

test('the addresses Settings shows are looked up for the admin and the account given', async () => {
  expect(await account.smartWalletAddressFor('0xad314')).toBe('0x5eed')
  expect(await account.isSmartWalletDeployed('0x5eed')).toBe(false)
  expect(await account.readManagedAccountAdminStatus('0x5eed', '0xad314')).toEqual({ admin: false })
  expect(calls).toEqual([
    ['getSmartWalletAddressForAdmin', '0xad314'],
    ['isSmartWalletDeployed', '0x5eed'],
    ['isSmartWalletDeployed', '0x5eed'],
  ])
})

test('revoking passes the key on, and a lone authorization is revoked by the managed wallet', async () => {
  await account.revokePublishAutomation(KEY)
  const sdk = await account.loadRevokeSdk()
  await sdk.revokePublishAutomation(KEY)
  await sdk.revokeAuthorization('0xother')
  expect(calls).toEqual([
    ['revokePublishAutomation', KEY],
    ['revokePublishAutomation', KEY],
    ['autoConnect', { client: 'client', chain: 'publish chain' }],
    [
      'revokePublishAuthorization',
      { wallet: { account: managedAccount, options: { kind: 'smart' } }, uid: '0xother' },
    ],
  ])
})
