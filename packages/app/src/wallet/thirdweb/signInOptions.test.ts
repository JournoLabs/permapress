// The sign-in options passed to Seed ("Change request: let the app choose the sign-in options").
import { expect, test } from 'bun:test'
import { initPublish, type PublishConfig } from '@seedprotocol/publish'
import { getWalletsForConnectButton } from '@seedprotocol/publish/thirdweb'
import { SIGN_IN_OPTIONS, withSignInOptions } from '../signInOptions'

const SEED_DEFAULT = ['farcaster', 'email', 'passkey', 'phone']

/** What the sign-in modal draws: each wallet's `getConfig().auth.options`. */
function modalOptions(thirdweb: PublishConfig['thirdweb']): unknown[] {
  initPublish({ thirdwebClientId: 'test-client', uploadApiBaseUrl: 'http://127.0.0.1:1', thirdweb })
  return getWalletsForConnectButton().map(
    (wallet) => (wallet.getConfig() as { auth?: { options?: string[] } } | undefined)?.auth?.options,
  )
}

test("no in-app 'wallet' login: it would make a thirdweb key the admin of a MetaMask user's account", () => {
  expect(SIGN_IN_OPTIONS).toEqual(['email', 'passkey'])
})

test('where the flag is on, the modal offers our options and the rest of the thirdweb config stays', () => {
  const thirdweb = withSignInOptions({ bundlerUrl: 'http://127.0.0.1:4337', sponsorGas: false }, 'development')
  expect(thirdweb).toEqual({ bundlerUrl: 'http://127.0.0.1:4337', sponsorGas: false, authOptions: ['email', 'passkey'] })
  expect(modalOptions(withSignInOptions(undefined, 'preview'))).toEqual([['email', 'passkey']])
})

test('where the flag is off, the config is unchanged and the modal offers Seed’s default list, as before', () => {
  for (const env of ['staging', 'production'] as const) {
    const config = { bundlerUrl: 'https://bundler.example.com' }
    expect(withSignInOptions(config, env)).toBe(config)
    expect(withSignInOptions(undefined, env)).toBeUndefined()
    expect(modalOptions(withSignInOptions(undefined, env))).toEqual([SEED_DEFAULT])
  }
})
