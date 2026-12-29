import type { PublishConfig } from '@seedprotocol/publish'
import { featureOn } from '~/helpers/features'
import type { PermapressEnv } from '~/helpers/features'

type SignInOption = NonNullable<NonNullable<PublishConfig['thirdweb']>['authOptions']>[number]

/**
 * The **Sign in with Seed** modal's options, behind the `sign-in-options` flag. Seed passes
 * `PublishConfig.thirdweb.authOptions` to both of its in-app wallets; unset, they offer
 * `['farcaster', 'email', 'passkey', 'phone']` ("Change request: let the app choose the sign-in options").
 */
// No social logins: a privacy product shouldn't open with Google or Apple. No 'wallet' either:
// thirdweb's in-app wallet login uses the author's wallet to sign one message and makes a
// thirdweb-held key the account's admin, as email does. An author who later signs in with that same
// wallet as their own admin would get a second account ("Change request: publish and unpublish with the author's own wallet as the account's admin").
// Thirdweb draws these in a fixed order (email, then passkey), whatever the order here.
export const SIGN_IN_OPTIONS: readonly SignInOption[] = ['email', 'passkey']

/**
 * `thirdweb` for `initPublish`, with our sign-in options where `sign-in-options` is on. Where it is
 * off, `thirdweb` is returned as it came, so Seed's default list applies.
 */
export function withSignInOptions(
  thirdweb: PublishConfig['thirdweb'],
  env?: PermapressEnv,
): PublishConfig['thirdweb'] {
  if (!featureOn('sign-in-options', env)) return thirdweb
  return { ...thirdweb, authOptions: [...SIGN_IN_OPTIONS] }
}
